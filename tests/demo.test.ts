import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../src/core/demo';
import { demoStatement } from '../src/core/demoStatement';
import { planImport } from '../src/core/import/plan';
import { detectLayout, readOperations } from '../src/core/import/statement';
import { readTable } from '../src/core/import/table';
import { recentAverage, summariseMonths } from '../src/core/expenses';
import { balanceOn, simulateLoan } from '../src/core/loans';
import { ENTITY_TYPES, schemas, type Loan } from '../src/core/model';
import { netWorthHistory, timeline } from '../src/core/portfolio';
import { pln } from './helpers';

const TODAY = '2026-12-23';

describe('demo household', () => {
  const data = demoHousehold(TODAY);

  it.each(['2026-12-23', '2028-02-29', '2027-01-01'])('is valid on %s', (today) => {
    const demo = demoHousehold(today);
    for (const type of ENTITY_TYPES) {
      const ids = demo[type].map((entity) => entity.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const entity of demo[type]) expect(schemas[type].safeParse(entity).error).toBeUndefined();
    }
  });

  it('matches the example loan from the specification', () => {
    const mortgage = data.liability[0] as Loan;
    expect(balanceOn(mortgage, TODAY)).toBe(pln(400_000));
    const rows = simulateLoan(mortgage).instalments;
    expect(rows[23]!.payment).toBe(pln(2700.83));
    expect(rows[24]!.payment).toBe(pln(2827.12));
    expect(rows).toHaveLength(324);
  });

  it('has the net worth and spending shown in the design', () => {
    const [now] = netWorthHistory(data, timeline(TODAY, 0));
    expect(Math.abs(now!.debts - pln(451_000))).toBeLessThan(pln(500));
    expect(Math.abs(now!.assets - pln(1_001_550))).toBeLessThan(pln(500));
    const [december] = summariseMonths(data, ['2026-12'], TODAY);
    expect(december!.total).toBe(pln(10_354.83));
    expect(recentAverage(data, TODAY)).toBe(pln(9_826.5));
  });
});

it('comes with a bank statement that shows every kind of proposal', async () => {
  for (const today of ['2026-12-24', '2027-01-02', '2027-02-28', '2028-03-31']) {
    const data = demoHousehold(today);
    const table = await readTable(demoStatement(data, today));
    const { operations, skipped } = readOperations(table, detectLayout(table));
    const { proposals } = planImport(operations, data, today);
    const count = (status: string) => proposals.filter((item) => item.status === status).length;
    expect([count('new'), count('similar'), count('own'), skipped.income], today).toEqual([10, 2, 1, 1]);
  }
});
