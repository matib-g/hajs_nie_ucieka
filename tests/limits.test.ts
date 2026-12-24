import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../src/core/demo';
import { summariseMonths } from '../src/core/expenses';
import { forecastMonths } from '../src/core/forecast';
import { categoryBudgets, changeLimits, limitIn, savedByLimits, suggestedLimit, typicalSpending, type LimitCategory } from '../src/core/limits';
import { emptyHousehold, limitSchema, type Expense, type Household, type Limit, type Mutation } from '../src/core/model';
import { expense, lease, pln } from './helpers';

const TODAY = '2026-12-23';
const once = (category: Expense['category'], amount: number, date: string) => expense({ category, amount: pln(amount), date });
const limit = (category: LimitCategory, amount: number | null, from = '2026-12-01'): Limit => ({
  id: `${category}@${from.slice(0, 7)}`,
  category,
  from,
  amount: amount === null ? null : pln(amount),
});

const data: Household = {
  ...emptyHousehold(),
  expense: [
    once('food', 2530, '2026-09-20'),
    once('transport', 480, '2026-09-18'),
    once('food', 2475, '2026-10-20'),
    once('transport', 545, '2026-10-18'),
    once('food', 2590, '2026-11-20'),
    once('transport', 505, '2026-11-18'),
    once('transport', 1650, '2026-11-04'),
    once('food', 2140, '2026-12-20'),
    once('transport', 430, '2026-12-18'),
    once('other', 1200, '2026-12-14'),
    once('fun', 350, '2026-12-31'),
    expense({ category: 'fun', amount: pln(89), date: '2026-12-28', every: 1 }),
  ],
  limit: [limit('food', 2600), limit('transport', 500), limit('fun', 400), limit('other', 1000)],
};

function budgets(source: Household, month: string) {
  const [summary] = summariseMonths(source, [month], TODAY);
  return categoryBudgets(source.limit, summary!, forecastMonths(source, [month], TODAY)[0]!.everyday);
}
const budget = (source: Household, month: string, category: string) => budgets(source, month).find((item) => item.category === category);

function apply(limits: Limit[], mutations: Mutation[]): Limit[] {
  const changed = new Set(mutations.map((mutation) => mutation.id));
  return [...limits.filter((item) => !changed.has(item.id)), ...mutations.flatMap((mutation) => (mutation.data ? [mutation.data as Limit] : []))];
}

describe('example from docs/specs/limity-wydatkow.md', () => {
  it('tells what is left and warns before a limit is passed', () => {
    expect(budgets(data, '2026-12')).toEqual([
      { category: 'food', paid: pln(2140), planned: 0, everyday: pln(390), limit: { amount: pln(2600), left: pln(460), status: 'fine' } },
      { category: 'other', paid: pln(1200), planned: 0, everyday: 0, limit: { amount: pln(1000), left: pln(-200), status: 'over' } },
      { category: 'fun', paid: 0, planned: pln(439), everyday: 0, limit: { amount: pln(400), left: pln(-39), status: 'planned' } },
      { category: 'transport', paid: pln(430), planned: 0, everyday: pln(115), limit: { amount: pln(500), left: pln(70), status: 'tight' } },
    ]);
  });

  it('counts only everyday spending as something that keeping the limits can save', () => {
    expect(savedByLimits(budgets(data, '2026-12'))).toBe(pln(45));
    // Plans alone already pass this limit, so all of the everyday spending is above it.
    const repair = { ...data, expense: [...data.expense, once('transport', 900, '2026-12-30')] };
    expect(savedByLimits(budgets(repair, '2026-12'))).toBe(pln(115));
  });

  it('keeps earlier months when a limit changes or ends', () => {
    const months = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03'];
    const amounts = (limits: Limit[]) => months.map((month) => limitIn(limits, 'food', month));
    const same = { home: null, transport: pln(500), fun: pln(400), other: pln(1000) };

    const lower = changeLimits(data.limit, '2027-02', { ...same, food: pln(2400) });
    expect(lower).toHaveLength(1);
    const changed = apply(data.limit, lower);
    expect(amounts(changed)).toEqual([null, pln(2600), pln(2600), pln(2400), pln(2400)]);

    const ended = apply(changed, changeLimits(changed, '2027-01', { ...same, food: null }));
    expect(amounts(ended)).toEqual([null, pln(2600), null, null, null]);
    for (const item of ended) expect(limitSchema.safeParse(item).success).toBe(true);
  });

  it('suggests typical amounts rounded up to 50 PLN', () => {
    const typical = typicalSpending(data, TODAY);
    expect(typical).toEqual({ food: pln(2530), transport: pln(545) });
    expect([typical.food!, typical.transport!, pln(550)].map(suggestedLimit)).toEqual([2550, 550, 550].map(pln));
  });
});

describe('edge cases', () => {
  it('does not count spending equal to the limit as too much', () => {
    const exact = { ...data, limit: [limit('other', 1200)] };
    expect(budget(exact, '2026-12', 'other')!.limit).toEqual({ amount: pln(1200), left: 0, status: 'fine' });
  });

  it('counts recurring and imported expenses, and shows an unused limit', () => {
    const imported = { ...once('food', 100, '2026-12-21'), id: 'bank-1' };
    expect(budget({ ...data, expense: [...data.expense, imported] }, '2026-12', 'food')!.limit!.left).toBe(pln(360));
    expect(budget(data, '2027-01', 'fun')).toMatchObject({ planned: pln(89), limit: { left: pln(311) } });
    expect(budget(data, '2027-01', 'other')).toMatchObject({ paid: 0, planned: 0, limit: { left: pln(1000), status: 'fine' } });
  });

  it('has no forecast in past months and no limit for instalments', () => {
    const past = { ...data, liability: [lease()], limit: [limit('transport', 2000, '2026-11-01')] };
    expect(budget(past, '2026-11', 'transport')).toMatchObject({ everyday: 0, limit: { left: pln(-155), status: 'over' } });
    expect(budget(past, '2026-11', 'instalments')).toMatchObject({ paid: pln(2800), limit: null });
    expect(limitSchema.safeParse({ ...limit('food', 1), category: 'instalments' }).success).toBe(false);
  });

  it('suggests amounts from the same months as the forecast, with recurring expenses', () => {
    const rent = expense({ category: 'home', amount: pln(980), date: '2026-07-10', every: 1 });
    expect(typicalSpending({ ...data, expense: [...data.expense, rent] }, TODAY)).toEqual({ home: pln(980), food: pln(2530), transport: pln(545) });
  });

  it('suggests nothing without history', () => {
    expect(typicalSpending(emptyHousehold(), TODAY)).toEqual({});
  });
});

it('shows every kind of warning in the demo', () => {
  const statuses = budgets(demoHousehold(TODAY), '2026-12').flatMap((item) => item.limit?.status ?? []);
  expect(new Set(statuses)).toEqual(new Set(['fine', 'tight', 'planned', 'over']));
});
