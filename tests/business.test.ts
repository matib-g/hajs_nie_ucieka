import { describe, expect, it } from 'vitest';
import { contributionBase, socialContributions } from '../src/core/business';
import { incomeSchema, type Business, type Contribution, type Income } from '../src/core/model';
import { NO_RELIEFS } from '../src/core/reliefs';
import { contributionLimit } from '../src/core/retirement';
import { calculateTax, monthlyNet } from '../src/core/tax';
import { taxRules } from '../src/core/taxRules';
import { business, income, pln } from './helpers';

const anna = { id: 'anna', name: 'Anna' };
const piotr = { id: 'piotr', name: 'Piotr' };
const rules = taxRules(2026)!;
const lump = (rate: number): Partial<Business['business']> => ({ tax: { form: 'lump', rate } });
const ikze = (amount: number): Contribution => ({ id: 'ikze', personId: 'anna', account: 'IKZE', date: '2026-05-10', amount: pln(amount) });

const run = (incomes: Income[], options: { year?: number; people?: (typeof anna)[]; contributions?: Contribution[]; joint?: boolean } = {}) =>
  calculateTax({
    people: options.people ?? [anna],
    incomes,
    contributions: options.contributions ?? [],
    reliefs: NO_RELIEFS,
    rules: taxRules(options.year ?? 2026)!,
    joint: options.joint ?? true,
    deductIkze: true,
  });

describe('examples from docs/specs/dzialalnosc-gospodarcza.md', () => {
  it.each([
    [2026, { tax: { form: 'scale' } }, 15_199.1, 168_879, 26_441, 127_238.78],
    [2026, { tax: { form: 'linear' } }, 8_275.07, 160_604, 30_515, 130_088.81],
    [2026, lump(12), 9_966.96, 213_557, 25_627, 133_284.92],
    [2027, { tax: { form: 'scale' } }, 15_063.68, 167_374, 25_960, 126_350.52],
    [2027, { tax: { form: 'linear' } }, 8_201.34, 159_173, 30_243, 128_929.86],
    [2027, lump(12), 9_966.96, 212_161, 25_459, 131_948.24],
  ] as [number, Partial<Business['business']>, number, number, number, number][])(
    '20 000 PLN of revenue and 4 000 PLN of costs in %i, %j',
    (year, terms, health, base, tax, net) => {
      const result = run([business(20_000, 4_000, terms)], { year });
      const row = result.people[0]!;
      expect(row.businessHealth).toBe(pln(health));
      expect(row.taxBase + row.linearBase + row.lumpBase).toBe(pln(base));
      expect(result.total).toBe(pln(tax));
      expect(result.net).toBe(pln(net));
      expect(result.gross).toBe(pln(192_000));
    },
  );

  it.each([
    [2026, 5_652, 1_788.29, 138.47],
    [2026, 1_441.8, 456.18, 0],
    [2026, 3_000, 949.2, 0],
    [2027, 6_019.8, 1_904.66, 147.49],
    [2027, 1_485, 469.85, 0],
  ])('contributions in %i from a base of %d PLN', (year, base, social, labourFund) => {
    expect(socialContributions(pln(base), true, taxRules(year)!.business)).toEqual({ social: pln(social), labourFund: pln(labourFund) });
  });

  it('adds business on the scale to a salary and charges only the health contribution', () => {
    const incomes = [income({ monthly: pln(14_000) }), business(5_000, 1_000, { social: { kind: 'none' } })];
    const result = run(incomes);
    expect(result.people[0]).toMatchObject({ businessContributions: 0, businessHealth: pln(5_072.9), taxBase: pln(189_967) });
    expect(result.total).toBe(pln(33_189));
    expect(result.net).toBe(pln(141_658.3));
    expect(monthlyNet([anna], incomes, NO_RELIEFS, rules, '2026-05')).toBe(pln(11_804.86));
  });

  it('counts only the months in which the business was active', () => {
    const result = run([business(10_000, 2_000, { tax: { form: 'linear' }, social: { kind: 'reduced' } }, { from: '2026-10-01' })]);
    expect(result.people[0]).toMatchObject({ businessContributions: pln(1_368.54), businessHealth: pln(1_297.62), linearBase: pln(21_334) });
    expect(result.total).toBe(pln(4_053));
  });

  it('splits deductions between lump sum rates in proportion to revenue', () => {
    const result = run([business(12_000, 0, lump(12)), business(4_000, 0, lump(8.5))]);
    expect(result.people[0]).toMatchObject({ businessContributions: pln(23_121.12), lumpBase: pln(165_557) });
    expect(result.total).toBe(pln(18_418));
  });

  it.each(['linear', 'lump'] as const)('%s rules out a joint return, but private rental does not', (form) => {
    const terms = form === 'lump' ? lump(12) : { tax: { form } };
    const job = income({ personId: 'piotr', monthly: pln(8_200) });
    const options = { people: [anna, piotr], joint: true };
    const excluded = run([job, business(20_000, 4_000, terms)], options);
    expect(excluded).toMatchObject({ jointExcluded: true, jointScaleTax: null, scaleTax: pln(6_229) });
    const scale = run([job, business(20_000, 4_000), income({ kind: 'rental', monthly: pln(1_500) })], options);
    expect(scale.jointExcluded).toBe(false);
    expect(scale.scaleTax).toBeLessThan(scale.separateScaleTax);
  });
});

describe('IKZE', () => {
  it('has a higher limit in the years with a business', () => {
    const data = { contribution: [ikze(20_000)], income: [business(20_000, 0, {}, { to: '2026-01-31' })] };
    expect(contributionLimit(data, 'anna', 'IKZE', rules).limit).toBe(pln(16_956));
    expect(contributionLimit(data, 'anna', 'IKZE', taxRules(2027)!).limit).toBe(pln(12_039.6));
    expect(contributionLimit(data, 'piotr', 'IKZE', rules).limit).toBe(pln(11_304));
    expect(run([business(20_000, 4_000, { tax: { form: 'linear' } })], { contributions: data.contribution })).toMatchObject({
      total: pln(27_293),
      people: [{ ikzeDeduction: pln(16_956) }],
    });
  });

  it('lowers the income with the higher tax first', () => {
    const incomes = [income({ monthly: pln(8_200) }), business(20_000, 4_000, { tax: { form: 'linear' }, social: { kind: 'none' } })];
    const before = run(incomes);
    const after = run(incomes, { contributions: [ikze(10_000)] });
    expect(after.scaleTax).toBe(before.scaleTax);
    expect(before.total - after.total).toBe(pln(1_900));
  });
});

describe('edge cases', () => {
  it('shows a loss without a negative tax', () => {
    const result = run([business(1_000, 3_000)]);
    expect(result.total).toBe(0);
    expect(result.net).toBe(-pln(24_000 + 23_121.12 + 5_072.9));
    expect(monthlyNet([anna], [business(0, 100)], NO_RELIEFS, rules, '2026-05')).toBeLessThan(-pln(100 + 1_926));
  });

  it('does not lower the tax on a salary with a business loss', () => {
    const job = income({ monthly: pln(8_200) });
    expect(run([job, business(1_000, 3_000, { social: { kind: 'none' } })]).total).toBe(run([job]).total);
  });

  it('keeps an entered base within the legal range', () => {
    const base = (value: number) => contributionBase(business(0, 0, { social: { kind: 'custom', base: pln(value) } }).business, rules.business);
    expect([base(100), base(3_000), base(9_000)]).toEqual([pln(1_441.8), pln(3_000), pln(5_652)]);
  });

  it('charges social contributions once for two businesses', () => {
    expect(run([business(5_000), business(3_000, 0, lump(3))]).people[0]!.businessContributions).toBe(pln(23_121.12));
  });

  it('uses the health step that matches revenue after social contributions', () => {
    const health = (monthly: number) => run([business(monthly, 0, { ...lump(12), social: { kind: 'none' } })]).people[0]!.businessHealth / 12;
    expect([5_000, 5_001, 25_000, 25_001].map(health)).toEqual([498.35, 830.58, 830.58, 1_495.04].map(pln));
  });

  it('still opens incomes saved before businesses existed', () => {
    const old = { id: 'job', name: 'Praca', kind: 'employment', personId: 'anna', monthly: 820_000, from: '2026-01-01', to: null };
    expect(incomeSchema.parse(old)).toEqual(old);
  });
});
