import {
  addMonths,
  dayInMonth,
  dayOf,
  monthOf,
  monthsBetween,
  type IsoDate,
  type IsoMonth,
} from './dates';
import { instalmentsOf } from './loans';
import type { Expense, Household, PaymentMark } from './model';
import { round } from './money';

export interface Occurrence {
  sourceId: string;
  name: string;
  category: Expense['category'];
  amount: number;
  date: IsoDate;
  every: Expense['every'];
  paid: boolean;
  /** True for loan and lease instalments, which come from the debts screen. */
  fromLiability: boolean;
}

export interface MonthSummary {
  month: IsoMonth;
  occurrences: Occurrence[];
  paid: number;
  planned: number;
  total: number;
}

export function dateInMonth(expense: Expense, month: IsoMonth): IsoDate | null {
  const distance = monthsBetween(monthOf(expense.date), month);
  const occurs = expense.every === 0 ? distance === 0 : distance >= 0 && distance % expense.every === 0;
  if (!occurs) return null;
  const date = dayInMonth(month, expense.day ?? dayOf(expense.date));
  return expense.until !== null && date > expense.until ? null : date;
}

/** The next occurrence after the given day, or null when there is none. */
export function nextDate(expense: Expense, after: IsoDate): IsoDate | null {
  if (expense.date > after) return dateInMonth(expense, monthOf(expense.date));
  if (expense.every === 0) return null;
  const passed = Math.floor(monthsBetween(monthOf(expense.date), monthOf(after)) / expense.every);
  for (const step of [passed, passed + 1]) {
    const date = dateInMonth(expense, addMonths(monthOf(expense.date), step * expense.every));
    if (date !== null && date > after) return date;
  }
  return null;
}

export const markId = (sourceId: string, date: IsoDate) => `${sourceId}@${date}`;

type Source = Pick<Household, 'expense' | 'liability' | 'paymentMark'>;

export function summariseMonths(data: Source, months: IsoMonth[], today: IsoDate): MonthSummary[] {
  const marks = new Map(data.paymentMark.map((mark: PaymentMark) => [markId(mark.sourceId, mark.date), mark.paid]));
  const isPaid = (sourceId: string, date: IsoDate) => marks.get(markId(sourceId, date)) ?? date <= today;
  const byMonth = new Map<IsoMonth, Occurrence[]>(months.map((month) => [month, []]));

  for (const liability of data.liability) {
    for (const row of instalmentsOf(liability)) {
      byMonth.get(monthOf(row.date))?.push({
        sourceId: liability.id,
        name: liability.name,
        category: 'instalments',
        amount: row.payment,
        date: row.date,
        every: 1,
        paid: isPaid(liability.id, row.date),
        fromLiability: true,
      });
    }
  }
  for (const expense of data.expense) {
    for (const [month, list] of byMonth) {
      const date = dateInMonth(expense, month);
      if (date === null) continue;
      const { id: sourceId, name, category, amount, every } = expense;
      list.push({ sourceId, name, category, amount, date, every, paid: isPaid(sourceId, date), fromLiability: false });
    }
  }

  return months.map((month) => {
    const occurrences = byMonth.get(month)!.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
    const paid = occurrences.filter((item) => item.paid).reduce((sum, item) => sum + item.amount, 0);
    const total = occurrences.reduce((sum, item) => sum + item.amount, 0);
    return { month, occurrences, paid, planned: total - paid, total };
  });
}

/** Average of the last three full months before `today` that had any expense. Null when there were none. */
export function recentAverage(data: Source, today: IsoDate): number | null {
  const months = [3, 2, 1].map((back) => addMonths(monthOf(today), -back));
  const used = summariseMonths(data, months, today).filter((month) => month.total > 0);
  if (used.length === 0) return null;
  return round(used.reduce((sum, month) => sum + month.total, 0) / used.length);
}

export function byCategory(occurrences: Occurrence[]): { category: Expense['category']; total: number }[] {
  const totals = new Map<Expense['category'], number>();
  for (const item of occurrences) totals.set(item.category, (totals.get(item.category) ?? 0) + item.amount);
  return [...totals].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}

/** Ends a recurring expense today, keeping everything that has already happened. */
export function endExpense(expense: Expense, today: IsoDate): Expense {
  return { ...expense, until: today };
}

/** Changes a recurring expense from its next occurrence on, so past months keep their amounts. */
export function splitExpense(expense: Expense, changed: Expense, today: IsoDate, id: string): Expense[] {
  const next = nextDate(expense, today);
  if (next === null) return [{ ...changed, date: expense.date, every: expense.every }];
  return [
    endExpense(expense, today),
    { ...changed, id, date: next, day: expense.day ?? dayOf(expense.date), every: expense.every, until: expense.until },
  ];
}
