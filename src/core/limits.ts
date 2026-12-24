import { addMonths, monthOf, type IsoDate, type IsoMonth } from './dates';
import { summariseMonths, type MonthSummary } from './expenses';
import { HISTORY, median, type MonthForecast } from './forecast';
import { EXPENSE_CATEGORIES, LIMIT_CATEGORIES, type Expense, type Household, type Limit, type Mutation } from './model';

export type LimitCategory = Limit['category'];

/**
 * over: more was paid than the limit allows.
 * planned: planned expenses will go over it.
 * tight: typical everyday spending would go over it.
 */
export type LimitStatus = 'fine' | 'tight' | 'planned' | 'over';

export interface CategoryBudget {
  category: Expense['category'];
  paid: number;
  planned: number;
  /** Everyday spending still expected this month. */
  everyday: number;
  /** Null when the category has no limit. */
  limit: { amount: number; left: number; status: LimitStatus } | null;
}

/** The amount in force for a category in a month, or null. */
export function limitIn(limits: Limit[], category: Expense['category'], month: IsoMonth): number | null {
  const started = limits.filter((limit) => limit.category === category && monthOf(limit.from) <= month);
  if (started.length === 0) return null;
  return started.reduce((latest, limit) => (limit.from > latest.from ? limit : latest)).amount;
}

function statusOf(limit: number, paid: number, planned: number, everyday: number): LimitStatus {
  if (paid > limit) return 'over';
  if (paid + planned > limit) return 'planned';
  return paid + planned + everyday > limit ? 'tight' : 'fine';
}

/** Categories that have a limit or any spending in the month. The largest spending comes first. */
export function categoryBudgets(limits: Limit[], summary: MonthSummary, everyday: MonthForecast['everyday'] = []): CategoryBudget[] {
  return EXPENSE_CATEGORIES.map((category): CategoryBudget => {
    const items = summary.occurrences.filter((item) => item.category === category);
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    const paid = items.reduce((sum, item) => sum + (item.paid ? item.amount : 0), 0);
    const planned = total - paid;
    const expected = everyday.find((item) => item.category === category)?.amount ?? 0;
    const amount = limitIn(limits, category, summary.month);
    return {
      category,
      paid,
      planned,
      everyday: expected,
      limit: amount === null ? null : { amount, left: amount - total, status: statusOf(amount, paid, planned, expected) },
    };
  })
    .filter((item) => item.limit !== null || item.paid + item.planned > 0)
    .sort((a, b) => b.paid + b.planned - (a.paid + a.planned));
}

/** How much of the predicted everyday spending would not happen if every limit was kept. */
export function savedByLimits(budgets: CategoryBudget[]): number {
  return budgets.reduce(
    (sum, { limit, everyday }) => sum + (limit ? Math.min(everyday, Math.max(0, everyday - limit.left)) : 0),
    0,
  );
}

/** Typical monthly spending of each category, with recurring expenses, from the same months as the forecast. */
export function typicalSpending(data: Household, today: IsoDate): Partial<Record<LimitCategory, number>> {
  const months = Array.from({ length: HISTORY }, (_, index) => addMonths(monthOf(today), index - HISTORY));
  const history = summariseMonths(data, months, today).filter((month) => month.occurrences.some((item) => item.every === 0));
  if (history.length === 0) return {};
  const typical = LIMIT_CATEGORIES.map((category) => {
    const totals = history.map((month) =>
      month.occurrences.reduce((sum, item) => sum + (item.category === category ? item.amount : 0), 0),
    );
    return [category, median(totals)] as const;
  });
  return Object.fromEntries(typical.filter(([, amount]) => amount > 0));
}

const STEP = 50_00;

/** Rounds up to 50 PLN, so that a typical month fits. */
export const suggestedLimit = (typical: number) => Math.ceil(typical / STEP) * STEP;

/** Sets the limits from a month on. Earlier months keep theirs, and later changes of the same category are dropped. */
export function changeLimits(limits: Limit[], month: IsoMonth, amounts: Record<LimitCategory, number | null>): Mutation[] {
  return LIMIT_CATEGORIES.filter((category) => amounts[category] !== limitIn(limits, category, month)).flatMap((category) => {
    const id = `${category}@${month}`;
    const later = limits.filter((limit) => limit.category === category && monthOf(limit.from) > month);
    return [
      { type: 'limit', id, data: { id, category, from: `${month}-01`, amount: amounts[category] } },
      ...later.map((limit): Mutation => ({ type: 'limit', id: limit.id, data: null })),
    ];
  });
}
