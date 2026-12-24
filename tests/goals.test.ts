import { describe, expect, it } from 'vitest';
import { fullMonths } from '../src/core/dates';
import { goalProgress, goalUsing, savedOn, summariseGoals } from '../src/core/goals';
import { emptyHousehold, type Goal, type GoalEntry, type Household } from '../src/core/model';
import { asset, event, goal, goalEntry, pln } from './helpers';

const TODAY = '2026-12-24';
const household = (patch: Partial<Household>): Household => ({ ...emptyHousehold(), ...patch });
const progress = (item: Goal, goalEntries: GoalEntry[], today = TODAY) => goalProgress(household({ goal: [item], goalEntry: goalEntries }), item, today);
const deposits = (amount: number) => [
  goalEntry('2026-08-05', 2_000),
  ...['2026-09-05', '2026-10-05', '2026-11-05', '2026-12-05'].map((date) => goalEntry(date, amount)),
];

const trip = goal({ due: '2027-07-01' });
const fund = goal({ id: 'ike', target: pln(100_000), due: '2030-01-01', assetIds: ['a'] });
const fundData: Partial<Household> = {
  asset: [asset({ account: 'IKE' })],
  assetEvent: [
    event('buy', '2026-03-01', 40_000, 200),
    event('price', '2026-05-31', 210),
    event('buy', '2026-09-10', 6_600, 30),
    event('price', '2026-11-30', 225),
    event('price', '2026-12-20', 230),
  ],
};

describe('examples from docs/specs/cele-finansowe.md', () => {
  it('needs more every month than the family saves', () => {
    expect(progress(trip, deposits(600))).toMatchObject({
      saved: pln(4_400),
      left: pln(7_600),
      monthly: pln(1_267),
      pace: pln(600),
      finish: '2028-01-24',
      status: 'behind',
    });
  });

  it('finishes in time at a faster pace', () => {
    expect(progress(trip, deposits(1_300))).toMatchObject({ left: pln(4_800), finish: '2027-04-24', status: 'on-track' });
  });

  it('follows the value of an asset', () => {
    expect(goalProgress(household({ ...fundData, goal: [fund] }), fund, TODAY)).toMatchObject({
      saved: pln(52_900),
      left: pln(47_100),
      monthly: pln(1_309),
      pace: pln(1_625),
      finish: '2029-05-24',
      status: 'on-track',
    });
  });

  it('adds up what all goals need every month', () => {
    const summary = summariseGoals(household({ ...fundData, goal: [fund, trip], goalEntry: deposits(600) }), TODAY);
    expect(summary).toMatchObject({ monthly: pln(2_576), saved: pln(57_300), target: pln(112_000) });
    expect(summary.open.map((item) => item.goal.id)).toEqual(['g', 'ike']);
  });
});

describe('status', () => {
  it('is reached with exactly the target, and needs nothing more', () => {
    expect(progress(trip, [goalEntry('2026-12-01', 12_000)])).toMatchObject({ status: 'reached', left: 0, monthly: null, finish: null, percent: 100 });
    expect(progress(trip, [goalEntry('2026-12-01', 11_999.99)]).status).not.toBe('reached');
  });

  it('is overdue only after the due date', () => {
    const short = goal({ due: TODAY });
    expect(progress(short, [goalEntry('2026-12-01', 2_000)])).toMatchObject({ status: 'open', monthly: pln(10_000) });
    expect(progress(short, [goalEntry('2026-12-01', 2_000)], '2026-12-25')).toMatchObject({ status: 'overdue', monthly: null });
  });

  it('is not judged without a due date or before the first full month', () => {
    expect(progress(goal(), deposits(600))).toMatchObject({ status: 'open', monthly: null, finish: '2028-01-24' });
    expect(progress(trip, [])).toMatchObject({ status: 'open', saved: 0, pace: null, monthly: pln(2_000) });
    expect(progress(trip, [goalEntry('2026-11-05', 2_000), goalEntry('2026-12-05', 600)])).toMatchObject({ status: 'open', pace: null });
  });

  it('has no finish when savings shrink or grow too slowly', () => {
    expect(progress(trip, [goalEntry('2026-08-05', 2_000), goalEntry('2026-10-05', 300, 'withdrawal')])).toMatchObject({ pace: pln(-100), finish: null, status: 'behind' });
    expect(progress(trip, [goalEntry('2026-08-05', 2_000), goalEntry('2026-10-05', 3)])).toMatchObject({ pace: pln(1), finish: null, status: 'behind' });
  });
});

it('counts entries and withdrawals up to a day, never below zero', () => {
  const data = household({ goalEntry: [goalEntry('2026-10-05', 500), goalEntry('2026-11-05', 700, 'withdrawal'), goalEntry('2026-11-05', 900, 'deposit', 'other')] });
  expect(savedOn(data, trip, '2026-10-04')).toBe(0);
  expect(savedOn(data, trip, '2026-10-05')).toBe(pln(500));
  expect(savedOn(data, trip, TODAY)).toBe(0);
});

it('leaves finished goals out of the sums and keeps their final amount', () => {
  const done = goal({ closed: '2026-11-10' });
  const { open, closed, saved, monthly } = summariseGoals(household({ goal: [done], goalEntry: deposits(600) }), TODAY);
  expect({ open, saved, monthly }).toEqual({ open: [], saved: 0, monthly: 0 });
  expect(closed[0]).toMatchObject({ saved: pln(3_800) });
});

it('says when goals hold more than ordinary accounts', () => {
  const account = (id: string) => asset({ id, class: 'account' });
  const data = household({
    asset: [account('a'), account('b')],
    assetEvent: [event('value', '2026-12-01', 3_000), event('value', '2026-12-01', 50_000, 0, 'b')],
    goal: [trip],
    goalEntry: deposits(600),
  });
  expect(summariseGoals(data, TODAY).uncovered).toBe(0);
  // An account that is a goal of its own cannot cover another one.
  const taken = { ...data, goal: [trip, goal({ id: 'cushion', assetIds: ['b'] })] };
  expect(summariseGoals(taken, TODAY).uncovered).toBe(pln(1_400));
  expect(goalUsing(taken, 'b', undefined)?.id).toBe('cushion');
  expect(goalUsing(taken, 'b', 'cushion')).toBeUndefined();
});

it('ignores deleted assets', () => {
  expect(goalProgress(household({ goal: [fund] }), fund, TODAY)).toMatchObject({ saved: 0, pace: null, status: 'open' });
});

it('counts full months', () => {
  expect(fullMonths('2026-12-24', '2027-07-01')).toBe(6);
  expect(fullMonths('2027-01-31', '2027-02-28')).toBe(1);
  expect(fullMonths('2027-01-31', '2027-02-27')).toBe(0);
  expect(fullMonths('2026-12-24', '2026-12-24')).toBe(0);
});
