import { describe, expect, it } from 'vitest';
import { emptyHousehold, type Business, type Child, type Deduction, type Income, type ZeroTax } from '../src/core/model';
import { childCounts, childCredit, internetAllowed, NO_RELIEFS, zeroTaxMonths, type Reliefs } from '../src/core/reliefs';
import { DEFAULT_ASSUMPTIONS, simulate } from '../src/core/simulation';
import { calculateTax, monthlyNet } from '../src/core/tax';
import { taxRules } from '../src/core/taxRules';
import { business, income, pln } from './helpers';

const anna = { id: 'anna', name: 'Anna' };
const piotr = { id: 'piotr', name: 'Piotr' };
const rules = taxRules(2026)!;
let counter = 0;

const child = (birthDate: string, patch: Partial<Child> = {}): Child => ({
  id: `c${counter++}`,
  name: 'Dziecko',
  birthDate,
  parentIds: ['anna', 'piotr'],
  studyUntil: null,
  disabled: false,
  ...patch,
});
const children = (count: number, patch: Partial<Child> = {}) => Array.from({ length: count }, (_, index) => child(`${2012 + index}-05-10`, patch));
const deduct = (kind: Deduction['kind'], amount: number, year = 2026): Deduction => ({ id: `d${counter++}`, personId: 'anna', kind, year, amount: pln(amount) });
const young = (birthDate: string): ZeroTax => ({ id: 'z', personId: 'anna', kind: 'young', birthDate });

const run = (incomes: Income[], reliefs: Partial<Reliefs>, options: { year?: number; people?: (typeof anna)[]; joint?: boolean } = {}) =>
  calculateTax({
    people: options.people ?? [anna],
    incomes,
    contributions: [],
    reliefs: { ...NO_RELIEFS, ...reliefs },
    rules: taxRules(options.year ?? 2026)!,
    joint: options.joint ?? true,
    deductIkze: true,
  });

const couple = [anna, piotr];
const salaries = (second: number) => [income({ monthly: pln(8_200) }), income({ personId: 'piotr', monthly: pln(second) })];

describe('child credit, examples from docs/specs/ulgi-podatkowe.md', () => {
  it.each([
    [2, 2_224.08, 17_441],
    [3, 4_224.12, 15_441],
  ])('%i children of a couple filing jointly', (count, credit, tax) => {
    const result = run(salaries(14_000), { child: children(count) }, { people: couple });
    expect(result.scaleTax).toBe(pln(19_665));
    expect(result.child).toMatchObject({ credit: pln(credit), refund: 0, overLimit: false });
    expect(result.total).toBe(pln(tax));
  });

  it('gives nothing for one child above the income limit', () => {
    const above = run(salaries(14_000), { child: children(1) }, { people: couple });
    expect(above.child).toEqual({ credit: 0, used: 0, refund: 0, overLimit: true });
    expect(above.total).toBe(pln(19_665));
    const disabled = run(salaries(14_000), { child: children(1, { disabled: true }) }, { people: couple });
    expect(disabled.total).toBe(pln(18_553));
  });

  it('compares the income with the limit to the grosz', () => {
    const one = children(1);
    expect(childCredit(one, pln(112_000), rules)).toEqual({ amount: pln(1_112.04), overLimit: false });
    expect(childCredit(one, pln(112_000.01), rules)).toEqual({ amount: 0, overLimit: true });
  });

  it('pays out what does not fit in the tax', () => {
    const result = run([income({ monthly: pln(4_806) })], { child: children(3, { parentIds: ['anna'] }) });
    expect(result.child).toEqual({ credit: pln(4_224.12), used: pln(2_012), refund: pln(2_212.12), overLimit: false });
    expect(result.total).toBe(0);
    expect(result.net).toBe(pln(47_498.32));
  });

  it('pays out no more than the contributions', () => {
    // 22.71% of 200 PLN a month
    const result = run([income({ monthly: pln(200) })], { child: children(2, { parentIds: ['anna'] }) });
    expect(result.child.refund).toBe(result.people[0]!.refundLimit);
    expect(result.net).toBe(pln(2_400));
  });

  it.each(['linear', 'lump'] as const)('gives nothing against the %s tax alone', (form) => {
    const terms: Partial<Business['business']> = { tax: form === 'lump' ? { form, rate: 12 } : { form } };
    const plain = run([business(20_000, 4_000, terms)], {});
    const result = run([business(20_000, 4_000, terms)], { child: children(2, { parentIds: ['anna'] }) });
    expect(result.child).toMatchObject({ used: 0, refund: 0 });
    expect(result.net).toBe(plain.net);
  });

  it('lets the parent on the scale use the whole credit', () => {
    const incomes = [business(20_000, 4_000, { tax: { form: 'linear' } }), income({ personId: 'piotr', monthly: pln(8_200) })];
    const result = run(incomes, { child: children(2) }, { people: couple });
    expect(result.jointExcluded).toBe(true);
    expect(result.scaleTax).toBe(pln(6_229));
    expect(result.child.used).toBe(pln(2_224));
  });
});

describe('months of the child credit', () => {
  it.each([
    ['2026-10-31', {}, 3],
    ['2008-03-01', {}, 3],
    ['2008-03-01', { studyUntil: '2027-06-30' }, 12],
    ['2001-04-20', { studyUntil: '2027-06-30' }, 4],
    ['2001-04-20', { disabled: true }, 12],
    ['2008-02-29', {}, 2],
    ['2027-01-01', {}, 0],
  ] as [string, Partial<Child>, number][])('born %s, %j', (birthDate, patch, months) => {
    const item = child(birthDate, patch);
    expect(Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`).filter((month) => childCounts(item, month))).toHaveLength(months);
  });

  it('drops the income limit when the second child is born during the year', () => {
    const { amount, overLimit } = childCredit([child('2020-01-01'), child('2026-12-24')], pln(500_000), rules);
    expect(overLimit).toBe(false);
    expect(amount).toBe(pln(13 * 92.67));
  });
});

describe('zero tax', () => {
  it('exempts pay of the young up to the limit', () => {
    const result = run([income({ monthly: pln(10_000) })], { zeroTax: [young('2003-07-20')] });
    expect(result.people[0]).toMatchObject({ exempt: pln(85_528), taxBase: pln(26_746), costs: pln(3_000) });
    expect(result.total).toBe(0);
    expect(result.net).toBe(pln(94_228.68));
  });

  it('ends with the 26th birthday', () => {
    const result = run([income({ monthly: pln(10_000) })], { zeroTax: [young('2000-07-20')] });
    expect(result.people[0]).toMatchObject({ exempt: pln(60_000), taxBase: pln(48_774) });
    expect(result.total).toBe(pln(2_253));
  });

  it('does not cover a business or other income of the young', () => {
    const incomes = [business(20_000, 4_000), income({ kind: 'other', monthly: pln(3_000) })];
    expect(run(incomes, { zeroTax: [young('2003-07-20')] }).total).toBe(run(incomes, {}).total);
  });

  it.each([
    [{ tax: { form: 'scale' } }, 83_351, 6_402, 147_277.78],
    [{ tax: { form: 'linear' } }, 75_076, 14_264, 146_339.81],
    [{ tax: { form: 'lump', rate: 12 } }, 128_029, 15_363, 143_548.92],
  ] as [Partial<Business['business']>, number, number, number][])('covers business revenue after moving back, %j', (terms, base, tax, net) => {
    const back: ZeroTax = { id: 'z', personId: 'anna', kind: 'return', firstYear: 2025 };
    const result = run([business(20_000, 4_000, terms)], { zeroTax: [back] });
    const row = result.people[0]!;
    expect(row.taxBase + row.linearBase + row.lumpBase).toBe(pln(base));
    expect(result.total).toBe(pln(tax));
    expect(result.net).toBe(pln(net));
  });

  it('covers first the income that is taxed the most', () => {
    const incomes = [income({ monthly: pln(14_000) }), business(20_000, 4_000, { tax: { form: 'linear' }, social: { kind: 'none' } })];
    const senior: ZeroTax = { id: 'z', personId: 'anna', kind: 'senior', from: '2025-02-01' };
    const result = run(incomes, { zeroTax: [senior] });
    expect([result.scaleTax, result.businessTax]).toEqual([pln(17_829), pln(18_442)]);
  });

  it('is given to both parents of four children without an entry', () => {
    const born = [...children(3), child('2026-12-31')];
    const result = run(salaries(14_000), { child: born }, { people: couple });
    expect(result.people.map((person) => person.exempt)).toEqual([pln(85_528), pln(85_528)]);
    expect(run(salaries(14_000), { child: children(3) }, { people: couple }).people[0]!.exempt).toBe(0);
  });

  it('lasts four years after moving back and starts with the retirement age', () => {
    const count = (item: ZeroTax, year: number) => zeroTaxMonths('anna', { ...NO_RELIEFS, zeroTax: [item] }, year).business.size;
    const back: ZeroTax = { id: 'z', personId: 'anna', kind: 'return', firstYear: 2023 };
    expect([2022, 2023, 2026, 2027].map((year) => count(back, year))).toEqual([0, 12, 12, 0]);
    expect(count({ id: 'z', personId: 'anna', kind: 'senior', from: '2026-10-15' }, 2026)).toBe(3);
  });

  it('raises the monthly take-home pay, but yearly reliefs do not', () => {
    const job = [income({ monthly: pln(8_200) })];
    const net = (reliefs: Partial<Reliefs>) => monthlyNet([anna], job, { ...NO_RELIEFS, ...reliefs }, rules, '2026-05');
    expect(net({ zeroTax: [young('2003-07-20')] })).toBeGreaterThan(net({}));
    expect(net({ child: children(2, { parentIds: ['anna'] }), deduction: [deduct('renovation', 20_000)] })).toBe(net({}));
  });
});

describe('deductions from income', () => {
  const job = [income({ monthly: pln(8_200) })];
  const all = [deduct('donation', 10_000), deduct('internet', 900), deduct('renovation', 20_000)];

  it('caps donations and internet costs', () => {
    const result = run(job, { deduction: all });
    expect(result.people[0]).toMatchObject({ reliefDeduction: pln(26_484), taxBase: pln(55_425) });
    expect(result.total).toBe(pln(3_051));
  });

  it('lowers the linear tax only with renovation costs', () => {
    const items = [deduct('renovation', 60_000), deduct('donation', 20_000), deduct('internet', 760), deduct('rehabilitation', 5_000)];
    const linear = run([business(20_000, 4_000, { tax: { form: 'linear' } })], { deduction: items });
    expect(linear.people[0]).toMatchObject({ reliefDeduction: pln(53_000), linearBase: pln(107_604) });
    expect(linear.total).toBe(pln(20_445));
  });

  it('lowers revenue taxed with the lump sum', () => {
    const items = [deduct('renovation', 60_000), deduct('donation', 20_000), deduct('internet', 760)];
    const lump = run([business(20_000, 4_000, { tax: { form: 'lump', rate: 12 } })], { deduction: items });
    expect(lump.people[0]).toMatchObject({ reliefDeduction: pln(68_160), lumpBase: pln(145_397) });
    expect(lump.total).toBe(pln(17_448));
  });

  it('allows internet costs in 2027 only after the first time in 2026', () => {
    const allowed = (years: number[], year: number) => internetAllowed('anna', years.map((item) => deduct('internet', 760, item)), taxRules(year)!);
    expect(allowed([2026], 2026)).toBe(true);
    expect(allowed([2025, 2026], 2026)).toBe(true);
    expect(allowed([2027], 2027)).toBe(false);
    expect(allowed([2026, 2027], 2027)).toBe(true);
    expect(allowed([2025, 2026, 2027], 2027)).toBe(false);
  });

  it('never deducts more than the income', () => {
    const result = run([income({ monthly: pln(3_000) })], { deduction: [deduct('renovation', 53_000)] });
    expect(result.people[0]).toMatchObject({ taxBase: 0 });
    expect(result.people[0]!.reliefDeduction).toBeLessThan(pln(53_000));
    expect(result.total).toBe(0);
  });
});

it('counts the reliefs in the IKZE refund of a simulation', () => {
  const data = { ...emptyHousehold(), person: [anna], income: [income({ monthly: pln(4_806) })] };
  const refund = (household: typeof data) => simulate(household, '2026-06-01', pln(5_000), DEFAULT_ASSUMPTIONS).run('ikze', 5).refund;
  expect(refund(data)).toBe(pln(600));
  // The credit is higher than the tax, so a lower tax only raises the payout.
  expect(refund({ ...data, child: children(3, { parentIds: ['anna'] }) })).toBe(pln(600));
  // Without any tax there is nothing to give back.
  expect(refund({ ...data, zeroTax: [young('2003-07-20')] })).toBe(0);
});
