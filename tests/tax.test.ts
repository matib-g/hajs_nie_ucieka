import { describe, expect, it } from 'vitest';
import { contributionLimit, okiTax } from '../src/core/retirement';
import { calculateTax } from '../src/core/tax';
import { NO_RELIEFS } from '../src/core/reliefs';
import { taxRules } from '../src/core/taxRules';
import { income, pln } from './helpers';

const people = [
  { id: 'anna', name: 'Anna' },
  { id: 'piotr', name: 'Piotr' },
];
const incomes = [
  income({ personId: 'anna', monthly: pln(8_200) }),
  income({ personId: 'piotr', monthly: pln(14_000) }),
  income({ personId: 'piotr', kind: 'rental', monthly: pln(1_500) }),
];
const contributions = [
  { id: 'c1', personId: 'anna', account: 'IKZE' as const, date: '2026-05-10', amount: pln(4_500) },
  { id: 'c2', personId: 'piotr', account: 'IKZE' as const, date: '2026-03-02', amount: pln(11_304) },
  { id: 'c3', personId: 'piotr', account: 'IKZE' as const, date: '2025-03-02', amount: pln(9_000) },
];
const rules = taxRules(2026)!;
const run = (joint: boolean, deductIkze: boolean) =>
  calculateTax({ people, incomes, contributions, reliefs: NO_RELIEFS, rules, joint, deductIkze });

describe('tax for 2026, examples from docs/specs/pierwsza-wersja.md', () => {
  it.each([
    [false, true, 19_901, 21_431],
    [true, true, 17_769, 19_299],
    [false, false, 24_058, 25_588],
    [true, false, 19_665, 21_195],
  ])('joint %s, IKZE %s', (joint, deductIkze, scale, total) => {
    const result = run(joint, deductIkze);
    expect(result.scaleTax).toBe(pln(scale));
    expect(result.rentalTax).toBe(pln(1_530));
    expect(result.total).toBe(pln(total));
  });

  it('shows the steps behind the result', () => {
    const { people: rows, net } = run(true, true);
    expect(rows.map((row) => row.taxBase)).toEqual([pln(77_409), pln(130_663)]);
    expect(rows.map((row) => row.scaleTax)).toEqual([pln(5_689), pln(14_212)]);
    expect(rows[0]!.socialContributions + rows[1]!.socialContributions).toBe(pln(36_523.44));
    expect(rows[0]!.healthContribution + rows[1]!.healthContribution).toBe(pln(20_688.84));
    expect(net).toBe(pln(207_888.72));
  });
});

describe('edge cases', () => {
  const single = (item: ReturnType<typeof income>) =>
    calculateTax({ people: [people[0]!], incomes: [item], contributions: [], reliefs: NO_RELIEFS, rules, joint: true, deductIkze: true });

  it('never returns a negative tax', () => {
    expect(single(income({ monthly: 0 })).total).toBe(0);
    expect(single(income({ monthly: pln(100) })).total).toBe(0);
  });

  it('stops pension and disability contributions at the yearly cap', () => {
    const result = single(income({ monthly: pln(50_000) })).people[0]!;
    // 11.26% of 282 600 PLN plus 2.45% of 600 000 PLN
    expect(result.socialContributions).toBe(pln(31_820.76 + 14_700));
  });

  it('counts only the months in which the income was active', () => {
    const result = single(income({ kind: 'other', monthly: pln(10_000), from: '2026-10-15', to: '2026-11-30' }));
    expect(result.gross).toBe(pln(20_000));
  });

  it('charges the higher rental rate above the threshold', () => {
    const result = single(income({ kind: 'rental', monthly: pln(10_000) }));
    expect(result.rentalTax).toBe(pln(8_500 + 2_500));
  });

  it('does not guess rules for unknown years', () => {
    expect(taxRules(2031)).toBeNull();
  });
});

describe('tax accounts', () => {
  it.each([
    [150_000, 0, 50_000, 425],
    [20_000, 40_000, 15_000, 127.5],
    [80_000, 20_000, 0, 0],
  ])('OKI in 2027: %i invested, %i saved', (investment, savings, base, tax) => {
    const result = okiTax({ investment: pln(investment), savings: pln(savings), other: 0 }, taxRules(2027)!.oki!);
    expect(result.base).toBe(pln(base));
    expect(result.tax).toBe(pln(tax));
  });

  it('counts limits per person and year', () => {
    expect(contributionLimit({ contribution: contributions, income: incomes }, 'anna', 'IKZE', rules)).toEqual({
      paid: pln(4_500),
      limit: pln(11_304),
      left: pln(6_804),
    });
    expect(contributionLimit({ contribution: contributions, income: incomes }, 'piotr', 'IKZE', rules).left).toBe(0);
  });
});
