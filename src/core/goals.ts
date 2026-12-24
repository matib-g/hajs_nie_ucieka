import { addMonths, endOfMonth, fullMonths, monthOf, monthsBetween, shiftMonths, type IsoDate } from './dates';
import { availableSavings } from './forecast';
import type { Asset, Goal, GoalEntry, Household } from './model';
import { round } from './money';
import { assetValueOn, eventsOf } from './portfolio';

/** Full months of history used to measure the pace. */
const HISTORY = 6;
/** A later finish would be a joke rather than a prediction. */
const MAX_MONTHS = 1200;

export type GoalStatus = 'reached' | 'overdue' | 'on-track' | 'behind' | 'open';

export interface GoalProgress {
  goal: Goal;
  saved: number;
  left: number;
  /** From 0 to 100. */
  percent: number;
  /** Needed every month to finish in time, in whole zlotys. Null without a due date, after it, or when reached. */
  monthly: number | null;
  /** Average monthly growth lately. Null before the first full month has passed. */
  pace: number | null;
  /** When the goal is reached at this pace. */
  finish: IsoDate | null;
  /** 'open' means there is nothing to judge: no due date, or no pace yet. */
  status: GoalStatus;
}

export const entriesOf = (data: Household, goalId: string): GoalEntry[] =>
  data.goalEntry.filter((entry) => entry.goalId === goalId).sort((a, b) => a.date.localeCompare(b.date));

export const assetsOf = (data: Household, goal: Goal): Asset[] => data.asset.filter((asset) => goal.assetIds.includes(asset.id));

export const signed = (entry: GoalEntry) => (entry.kind === 'deposit' ? entry.amount : -entry.amount);

export function savedOn(data: Household, goal: Goal, date: IsoDate): number {
  const saved =
    goal.assetIds.length > 0
      ? assetsOf(data, goal).reduce((sum, asset) => sum + assetValueOn(asset, eventsOf(data, asset.id), data.quote, date), 0)
      : entriesOf(data, goal.id).reduce((sum, entry) => (entry.date <= date ? sum + signed(entry) : sum), 0);
  return Math.max(0, saved);
}

/** The first day with any value. For assets, the day when the newest of them appeared. */
export function startOf(data: Household, goal: Goal): IsoDate | null {
  if (goal.assetIds.length === 0) return entriesOf(data, goal.id)[0]?.date ?? null;
  const starts = assetsOf(data, goal).flatMap((asset) => eventsOf(data, asset.id).slice(0, 1).map((event) => event.date));
  return starts.length === 0 ? null : starts.reduce((latest, date) => (date > latest ? date : latest));
}

function paceOf(data: Household, goal: Goal, today: IsoDate): number | null {
  const start = startOf(data, goal);
  if (start === null) return null;
  // The first month is left out: it usually holds money that was saved earlier.
  const months = Math.min(HISTORY, monthsBetween(start, today) - 1);
  if (months < 1) return null;
  const end = (back: number) => savedOn(data, goal, endOfMonth(addMonths(monthOf(today), -back)));
  return round((end(1) - end(months + 1)) / months);
}

export function goalProgress(data: Household, goal: Goal, today: IsoDate): GoalProgress {
  const saved = savedOn(data, goal, today);
  const left = Math.max(0, goal.target - saved);
  const pace = paceOf(data, goal, today);
  const months = left > 0 && pace !== null && pace > 0 ? Math.ceil(left / pace) : null;
  const finish = months !== null && months <= MAX_MONTHS ? shiftMonths(today, months) : null;
  const inTime = goal.due !== null && goal.due >= today;
  return {
    goal,
    saved,
    left,
    percent: Math.min(100, (saved / goal.target) * 100),
    monthly: left > 0 && inTime ? Math.ceil(left / Math.max(1, fullMonths(today, goal.due!)) / 100) * 100 : null,
    pace,
    finish,
    status: statusOf(),
  };

  function statusOf(): GoalStatus {
    if (left === 0) return 'reached';
    if (goal.due === null) return 'open';
    if (!inTime) return 'overdue';
    if (pace === null) return 'open';
    return finish !== null && finish <= goal.due ? 'on-track' : 'behind';
  }
}

export interface GoalsSummary {
  /** The nearest due date first, goals without one last. */
  open: GoalProgress[];
  /** The most recently finished first, as they were on that day. */
  closed: GoalProgress[];
  saved: number;
  target: number;
  monthly: number;
  /** How much more was put aside for goals than there is on ordinary accounts. Zero when it all fits. */
  uncovered: number;
}

export function summariseGoals(data: Household, today: IsoDate): GoalsSummary {
  const open = data.goal
    .filter((goal) => goal.closed === null)
    .map((goal) => goalProgress(data, goal, today))
    .sort((a, b) => (a.goal.due ?? '9999').localeCompare(b.goal.due ?? '9999') || a.goal.name.localeCompare(b.goal.name, 'pl'));
  const closed = data.goal
    .filter((goal) => goal.closed !== null)
    .map((goal) => goalProgress(data, goal, goal.closed!))
    .sort((a, b) => b.goal.closed!.localeCompare(a.goal.closed!));
  const sum = (pick: (item: GoalProgress) => number) => open.reduce((total, item) => total + pick(item), 0);

  const taken = new Set(open.flatMap(({ goal }) => goal.assetIds));
  const free = availableSavings({ ...data, asset: data.asset.filter((asset) => !taken.has(asset.id)) }, today);
  const promised = sum((item) => (item.goal.assetIds.length === 0 ? item.saved : 0));
  return {
    open,
    closed,
    saved: sum((item) => item.saved),
    target: sum((item) => item.goal.target),
    monthly: sum((item) => item.monthly ?? 0),
    uncovered: Math.max(0, promised - free),
  };
}

/** Another open goal that already counts this asset. */
export const goalUsing = (data: Household, assetId: string, exceptGoalId: string | undefined): Goal | undefined =>
  data.goal.find((goal) => goal.closed === null && goal.id !== exceptGoalId && goal.assetIds.includes(assetId));
