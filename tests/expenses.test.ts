import { describe, expect, it } from 'vitest';
import { byCategory, dateInMonth, nextDate, recentAverage, splitExpense, summariseMonths } from '../src/core/expenses';
import type { Expense } from '../src/core/model';
import { expense, lease, pln } from './helpers';

const TODAY = '2026-12-23';
const monthly = (amount: number, date: string) => expense({ amount: pln(amount), date, every: 1 });
const once = (amount: number, date: string) => expense({ amount: pln(amount), date });
const data = {
  liability: [],
  paymentMark: [],
  expense: [
    monthly(2700.83, '2026-07-05'),
    monthly(1400, '2026-07-05'),
    monthly(900, '2026-07-05'),
    monthly(980, '2026-07-10'),
    monthly(165, '2026-07-15'),
    monthly(89, '2026-07-28'),
    once(2530, '2026-09-20'),
    once(480, '2026-09-18'),
    once(2475, '2026-10-20'),
    once(545, '2026-10-18'),
    once(2590, '2026-11-20'),
    once(505, '2026-11-18'),
    once(1650, '2026-11-04'),
    once(2140, '2026-12-20'),
    once(430, '2026-12-18'),
    once(1200, '2026-12-14'),
    once(350, '2026-12-31'),
  ] as Expense[],
};

describe('December 2026, example from docs/specs/pierwsza-wersja.md', () => {
  it('adds up each month', () => {
    const months = summariseMonths(data, ['2026-09', '2026-10', '2026-11', '2026-12'], TODAY);
    expect(months.map((month) => month.total)).toEqual([9244.83, 9254.83, 10979.83, 10354.83].map(pln));
    expect(months[3]).toMatchObject({ paid: pln(9915.83), planned: pln(439) });
  });

  it('compares with the average of the previous three months', () => {
    expect(recentAverage(data, TODAY)).toBe(pln(9826.5));
  });
});

describe('recurring expenses', () => {
  const rent = expense({ date: '2027-01-31', every: 1 });

  it('falls on the last day of shorter months and then returns to the original day', () => {
    expect(dateInMonth(rent, '2027-02')).toBe('2027-02-28');
    expect(dateInMonth(rent, '2027-03')).toBe('2027-03-31');
    expect(dateInMonth(rent, '2026-12')).toBeNull();
  });

  it('supports quarterly and yearly expenses', () => {
    const quarterly = expense({ date: '2026-11-15', every: 3 });
    expect(dateInMonth(quarterly, '2027-01')).toBeNull();
    expect(dateInMonth(quarterly, '2027-02')).toBe('2027-02-15');
    expect(nextDate(expense({ date: '2020-03-12', every: 12 }), TODAY)).toBe('2027-03-12');
  });

  it('finds the next date', () => {
    expect(nextDate(expense({ date: '2026-07-28', every: 1 }), TODAY)).toBe('2026-12-28');
    expect(nextDate(expense({ date: '2026-07-23', every: 1 }), TODAY)).toBe('2027-01-23');
    expect(nextDate(expense({ date: '2026-07-23' }), TODAY)).toBeNull();
    expect(nextDate(expense({ date: '2026-07-28', every: 1, until: '2026-12-01' }), TODAY)).toBeNull();
  });

  it('changes the amount from the next occurrence and keeps the original day', () => {
    const old = expense({ date: '2026-01-31', every: 1 });
    const [ended, changed] = splitExpense(old, { ...old, amount: pln(150) }, '2027-02-10', 'new');
    expect(ended).toMatchObject({ id: old.id, amount: pln(100), until: '2027-02-10' });
    expect(changed).toMatchObject({ id: 'new', amount: pln(150), date: '2027-02-28' });
    expect(dateInMonth(changed!, '2027-03')).toBe('2027-03-31');
    const source = { ...data, expense: [ended!, changed!] };
    const totals = summariseMonths(source, ['2027-01', '2027-02', '2027-03'], TODAY).map((month) => month.total);
    expect(totals).toEqual([100, 150, 150].map(pln));
  });

  it('keeps history after it ends', () => {
    const ended = { ...data, expense: [expense({ every: 1, until: '2026-09-30' })] };
    const totals = summariseMonths(ended, ['2026-09', '2026-10'], TODAY).map((month) => month.total);
    expect(totals).toEqual([pln(100), 0]);
  });
});

it('takes instalments from debts and lets each payment be marked by hand', () => {
  const marked = {
    ...data,
    liability: [lease()],
    paymentMark: [{ id: 'm', sourceId: 'lease', date: '2026-12-05', paid: false }],
    expense: [],
  };
  const [december] = summariseMonths(marked, ['2026-12'], TODAY);
  expect(december).toMatchObject({ paid: 0, planned: pln(2_800) });
  expect(december!.occurrences[0]).toMatchObject({ fromLiability: true, category: 'instalments' });
});

it('groups by category from the largest', () => {
  const [month] = summariseMonths(
    {
      ...data,
      expense: [expense({ category: 'food', amount: 5 }), expense({ amount: 3 }), expense({ amount: 4 })],
    },
    ['2026-07'],
    TODAY,
  );
  expect(byCategory(month!.occurrences)).toEqual([
    { category: 'home', total: 7 },
    { category: 'food', total: 5 },
  ]);
});
