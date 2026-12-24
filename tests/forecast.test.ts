import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../src/core/demo';
import { summariseMonths } from '../src/core/expenses';
import { adjustable, availableSavings, everydaySpending, forecastMonths } from '../src/core/forecast';
import { emptyHousehold, type Expense, type Household } from '../src/core/model';
import { asset, event, expense, income, pln } from './helpers';

const TODAY = '2026-12-23';
const monthly = (amount: number, date: string) => expense({ amount: pln(amount), date, every: 1 });
const once = (category: Expense['category'], amount: number, date: string) => expense({ category, amount: pln(amount), date });

function household(patch: Partial<Household> = {}): Household {
  return {
    ...emptyHousehold(),
    person: [
      { id: 'anna', name: 'Anna' },
      { id: 'piotr', name: 'Piotr' },
    ],
    income: [
      income({ personId: 'anna', monthly: pln(8_200) }),
      income({ personId: 'piotr', monthly: pln(14_000) }),
      income({ personId: 'piotr', kind: 'rental', monthly: pln(1_500) }),
    ],
    expense: [
      monthly(2700.83, '2026-07-05'),
      monthly(1400, '2026-07-05'),
      monthly(900, '2026-07-05'),
      monthly(980, '2026-07-10'),
      monthly(165, '2026-07-15'),
      monthly(89, '2026-07-28'),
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
    ],
    ...patch,
  };
}
const forecast = (data: Household, month: string) => forecastMonths(data, [month], TODAY)[0]!;

describe('example from docs/specs/prognoza-budzetu.md', () => {
  const data = household();

  it('takes the median of everyday spending, so tyres do not count', () => {
    expect(everydaySpending(data, TODAY)).toEqual({
      months: 3,
      typical: [
        { category: 'food', amount: pln(2530) },
        { category: 'transport', amount: pln(545) },
      ],
    });
  });

  it('predicts only the rest of the current month', () => {
    expect(forecast(data, '2026-12')).toMatchObject({
      income: pln(16_799.98),
      paid: pln(9_915.83),
      planned: pln(439),
      everyday: [
        { category: 'food', amount: pln(390) },
        { category: 'transport', amount: pln(115) },
      ],
      balance: pln(5_940.15),
    });
  });

  it('predicts a surplus next month, and a shortfall after a large planned expense', () => {
    expect(forecast(data, '2027-01')).toMatchObject({ everydayTotal: pln(3_075), balance: pln(7_490.15) });
    const repair = once('transport', 9_000, '2027-01-12');
    expect(forecast({ ...data, expense: [...data.expense, repair] }, '2027-01').balance).toBe(pln(-1_509.85));
  });

  it('gives past months their real result without a prediction', () => {
    expect(forecast(data, '2026-11')).toMatchObject({ everyday: [], balance: pln(16_799.98 - 10_979.83) });
  });
});

describe('income', () => {
  it('counts only in the months when it is active', () => {
    const data = household({ income: [income({ kind: 'rental', monthly: pln(1_000), from: '2027-03-15', to: '2027-04-30' })] });
    const results = forecastMonths(data, ['2027-02', '2027-03', '2027-04', '2027-05'], TODAY).map((item) => item.income);
    expect(results).toEqual([0, 915, 915, 0].map(pln));
  });

  it('does not count tax that comes back after the yearly return', () => {
    const settled = household({
      taxSettings: [{ id: 'tax', joint: true, deductIkze: true }],
      contribution: [{ id: 'c', personId: 'piotr', account: 'IKZE', date: '2026-02-01', amount: pln(11_304) }],
    });
    expect(forecast(settled, '2026-12').income).toBe(pln(16_799.98));
  });

  it('gives no result without any income or without tax rules for the year', () => {
    expect(forecast(household({ income: [] }), '2027-01')).toMatchObject({ income: null, balance: null });
    expect(forecast(household(), '2035-01')).toMatchObject({ income: null, balance: null });
  });
});

describe('everyday spending', () => {
  it('is zero without history', () => {
    const data = household({ expense: [monthly(980, '2026-07-10')] });
    expect(everydaySpending(data, TODAY)).toEqual({ months: 0, typical: [] });
    expect(forecast(data, '2027-01').everydayTotal).toBe(0);
  });

  it('never goes below zero when more was already spent', () => {
    const data = household();
    const more = { ...data, expense: [...data.expense, once('food', 900, '2026-12-22')] };
    expect(forecast(more, '2026-12').everyday).toEqual([{ category: 'transport', amount: pln(115) }]);
  });
});

it('lists planned one-off expenses from the largest, without paid and recurring ones', () => {
  const data = household({
    expense: [monthly(980, '2026-07-10'), once('fun', 350, '2026-12-31'), once('home', 2_300, '2026-12-29'), once('food', 100, '2026-12-20')],
  });
  const [month] = summariseMonths(data, ['2026-12'], TODAY);
  expect(adjustable(month!).map((item) => item.amount)).toEqual([pln(2_300), pln(350)]);
});

it('counts savings only on ordinary accounts', () => {
  const data = household({
    asset: [asset({ id: 'a', class: 'account' }), asset({ id: 'b', class: 'account', account: 'OKI' }), asset({ id: 'c', class: 'gold' })],
    assetEvent: [event('value', '2026-12-01', 5_000, 0, 'a'), event('value', '2026-12-01', 7_000, 0, 'b'), event('buy', '2026-12-01', 900, 1, 'c')],
  });
  expect(availableSavings(data, TODAY)).toBe(pln(5_000));
});

it('shows both a surplus and a shortfall in the demo', () => {
  const months = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'];
  const balances = forecastMonths(demoHousehold(TODAY), months, TODAY).map((item) => item.balance!);
  expect(balances.map((balance) => balance > 0)).toEqual([true, true, true, true, false, true]);
});
