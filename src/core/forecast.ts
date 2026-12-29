import { addMonths, monthOf, yearOf, type IsoDate, type IsoMonth } from './dates';
import { summariseMonths, type MonthSummary, type Occurrence } from './expenses';
import { EXPENSE_CATEGORIES, type Expense, type Household } from './model';
import { round } from './money';
import { assetValueOn, eventsOf, isAccount } from './portfolio';
import { monthlyNet } from './tax';
import { taxRules } from './taxRules';

/** Full months of history used to predict everyday spending. */
export const HISTORY = 6;

type Category = Expense['category'];

export interface EverydaySpending {
  /** How many past months the prediction is based on. */
  months: number;
  typical: { category: Category; amount: number }[];
}

export interface MonthForecast {
  month: IsoMonth;
  /** Take-home pay. Null when no income was entered or the tax rules for that year are unknown. */
  income: number | null;
  paid: number;
  planned: number;
  /** Everyday spending still expected, by category. Empty for months that have ended. */
  everyday: { category: Category; amount: number }[];
  everydayTotal: number;
  /** Surplus, or a shortfall when negative. Null when the income is null. */
  balance: number | null;
}

const sum = (items: { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

/** Typical monthly one-off spending. The median keeps a single holiday from raising every later month. */
export function everydaySpending(data: Household, today: IsoDate): EverydaySpending {
  const months = Array.from({ length: HISTORY }, (_, index) => addMonths(monthOf(today), index - HISTORY));
  const history = summariseMonths(data, months, today)
    .map((month) => month.occurrences.filter((item) => item.every === 0))
    .filter((items) => items.length > 0);
  if (history.length === 0) return { months: 0, typical: [] };
  const typical = EXPENSE_CATEGORIES.map((category) => ({
    category,
    amount: median(history.map((items) => sum(items.filter((item) => item.category === category)))),
  }));
  return { months: history.length, typical: typical.filter((item) => item.amount > 0) };
}

function takeHome(data: Household, month: IsoMonth): number | null {
  const rules = taxRules(yearOf(month));
  if (!rules || data.income.length === 0) return null;
  return monthlyNet(data.person, data.income, data, rules, month);
}

export function forecastMonths(data: Household, months: IsoMonth[], today: IsoDate): MonthForecast[] {
  const { typical } = everydaySpending(data, today);
  return summariseMonths(data, months, today).map(({ month, occurrences, paid, planned, total }) => {
    // What was already bought this month is part of the typical amount; planned purchases come on top of it.
    const bought = occurrences.filter((item) => item.every === 0 && item.paid);
    const everyday =
      month < monthOf(today)
        ? []
        : typical
            .map(({ category, amount }) => ({
              category,
              amount: amount - sum(bought.filter((item) => item.category === category)),
            }))
            .filter((item) => item.amount > 0);
    const everydayTotal = sum(everyday);
    const income = takeHome(data, month);
    return { month, income, paid, planned, everyday, everydayTotal, balance: income === null ? null : income - total - everydayTotal };
  });
}

/** One-off expenses that are planned but not paid, so they can still be moved or reduced. Largest first. */
export function adjustable(month: MonthSummary): Occurrence[] {
  return month.occurrences.filter((item) => item.every === 0 && !item.paid).sort((a, b) => b.amount - a.amount);
}

/** Money on ordinary accounts and deposits. Tax-advantaged accounts are left out, because withdrawals have consequences. */
export function availableSavings(data: Household, today: IsoDate): number {
  return data.asset
    .filter((asset) => isAccount(asset) && asset.account === 'regular')
    .reduce((total, asset) => total + assetValueOn(asset, eventsOf(data, asset.id), data, today), 0);
}
