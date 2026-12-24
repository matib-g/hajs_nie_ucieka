import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../src/core/demo';
import { emptyHousehold, type Household, type Loan } from '../src/core/model';
import { breakEven, DEFAULT_ASSUMPTIONS, inTodaysMoney, simulate, simulationOptions, type Assumptions } from '../src/core/simulation';
import { asset, business, event, income, lease, loan, pln } from './helpers';

const TODAY = '2027-01-10';

/** The family from docs/specs/symulacja.md. */
function family(patch: Partial<Household> = {}): Household {
  return {
    ...emptyHousehold(),
    person: [{ id: 'piotr', name: 'Piotr' }],
    income: [income({ personId: 'piotr', monthly: pln(14_000) })],
    liability: [loan()],
    ...patch,
  };
}

const run = (key: string, years = 10, options: { data?: Household; amount?: number; today?: string; use?: Partial<Assumptions> } = {}) =>
  simulate(options.data ?? family(), options.today ?? TODAY, pln(options.amount ?? 50_000), { ...DEFAULT_ASSUMPTIONS, ...options.use }).run(key, years);

describe('50 000 PLN for 10 years', () => {
  it.each([
    ['loan:loan', 50_483.09, 0, 0, 100_483.09],
    ['ike', 48_357.57, 0, 3_656.98, 94_700.58],
    ['ikze', 49_518.79, 3_852, 9_564.56, 93_806.23],
    ['oki', 46_394.13, 0, 5_830.75, 90_563.39],
    ['fund', 48_357.57, 0, 9_187.94, 89_169.63],
    ['bonds', 31_444.73, 0, 5_974.5, 75_470.23],
    ['gold', 24_012.21, 0, 3_700.61, 70_311.6],
    ['savings', 16_960.21, 0, 3_222.44, 63_737.77],
  ])('%s matches the specification', (key, growth, refund, costs, value) => {
    expect(run(key)).toMatchObject({ growth: pln(growth), refund: pln(refund), costs: pln(costs), value: pln(value) });
  });

  it('shows what is left when IKE or IKZE is closed early', () => {
    expect(run('ike').early).toBe(pln(89_169.63));
    expect(run('ikze').early).toBe(pln(88_595.6));
    expect(run('fund').early).toBeNull();
  });

  it('finds the growth at which a fund on IKE catches up with the loan', () => {
    const simulation = simulate(family(), TODAY, pln(50_000), DEFAULT_ASSUMPTIONS);
    expect(breakEven(simulation, 'ike', 10, pln(100_483.09))).toBeCloseTo(7.66, 2);
    expect(breakEven(simulation, 'gold', 10, pln(1e9))).toBeNull();
  });

  it('converts to today\'s money', () => {
    expect(inTodaysMoney(pln(100_483.09), 3, 10)).toBe(pln(74_768.86));
  });
});

describe('overpaying a loan', () => {
  it('keeps the freed instalments once the loan ends earlier', () => {
    expect(run('loan:loan', 25).value).toBe(pln(243_854.77));
  });

  it('puts what exceeds the balance on a savings account', () => {
    const small = loan({ principal: pln(12_000), months: 24, rates: [{ from: '2027-01-01', percent: 11 }] });
    const result = run('loan:loan', 10, { data: family({ liability: [small] }) });
    expect(result.rest).toBe(pln(38_449.29));
    expect(result.value).toBe(pln(65_019.81));
  });

  it('overpays the other loan with the leftover and the freed instalments', () => {
    const small = { ...loan({ principal: pln(12_000), months: 24, rates: [{ from: '2027-01-01', percent: 11 }] }), id: 'small', name: 'Gotówkowy' };
    const data = family({ liability: [loan(), small] });
    const result = run('loan:small', 10, { data });
    expect(result).toMatchObject({ rest: pln(38_449.29), nextLoans: ['Kredyt'], value: pln(101_397.01) });
    expect(run('loan:small', 25, { data }).value).toBe(pln(245_776.89));
    // A loan cheaper than the savings account is left alone.
    expect(run('loan:small', 10, { data, use: { savings: 10 } }).nextLoans).toEqual([]);
  });

  it('is worth exactly the amount on the first day', () => {
    expect(run('loan:loan', 0).value).toBe(pln(50_000));
  });

  it('works for a loan whose first instalment is still ahead', () => {
    const result = run('loan:loan', 10, { today: '2026-12-24' });
    // The same schedule, seen a few weeks earlier.
    expect(result.rest).toBe(0);
    expect(Math.abs(result.value - pln(100_483.09))).toBeLessThan(pln(1_000));
  });

  it('gives only the savings account interest when the loan is free', () => {
    const free = loan({ rates: [{ from: '2027-01-01', percent: 0 }] });
    expect(run('loan:loan', 10, { data: family({ liability: [free] }) }).value).toBe(pln(50_000));
  });
});

describe('other cases', () => {
  it('taxes OKI above the exemption only when the fund qualifies', () => {
    expect(run('oki', 10, { amount: 150_000, use: { okiExempt: true } }).value).toBe(pln(282_957.3));
    expect(run('oki', 10, { use: { okiExempt: true } }).costs).toBe(0);
  });

  it('counts what a person already has on OKI', () => {
    const data = family({
      asset: [asset({ account: 'OKI', class: 'account', personId: 'piotr' })],
      assetEvent: [event('value', '2027-01-02', 100_000)],
    });
    expect(run('oki', 10, { data, use: { okiExempt: true } }).value).toBe(pln(90_563.39));
  });

  it('charges a fee for redeeming bonds early', () => {
    expect(run('bonds', 5).value).toBe(pln(59_689.4));
    expect(run('bonds', 12).value).toBe(pln(79_472.04));
    expect(run('bonds', 3, { use: { bonds: 0 } }).value).toBe(pln(50_000));
  });

  it('does not tax a loss', () => {
    const result = run('fund', 1, { use: { fund: -10 } });
    expect(result).toMatchObject({ value: pln(45_000), costs: 0 });
  });

  it('uses an ordinary account when the IKE limit is used up', () => {
    const data = family({ contribution: [{ id: 'c', personId: 'piotr', account: 'IKE', date: '2027-01-02', amount: pln(30_099) }] });
    expect(run('ike', 10, { data })).toMatchObject({ rest: pln(50_000), value: run('fund').value });
  });

  it('gives no IKZE refund without income', () => {
    expect(run('ikze', 10, { data: family({ income: [] }) }).refund).toBe(0);
    expect(run('ikze', 10, { data: emptyHousehold() }).refund).toBe(0);
  });

  it('gives the IKZE deposit to the person with the higher tax base first', () => {
    const data = family({
      person: [{ id: 'anna', name: 'Anna' }, { id: 'piotr', name: 'Piotr' }],
      income: [income({ personId: 'anna', monthly: pln(8_200) }), income({ personId: 'piotr', monthly: pln(14_000) })],
    });
    expect(run('ikze', 10, { data, amount: 12_039.6 }).refund).toBe(pln(3_852));
  });

  it('prefers a person taxed with the linear tax over a lower rate on the scale', () => {
    const data = family({
      person: [{ id: 'anna', name: 'Anna' }, { id: 'piotr', name: 'Piotr' }],
      income: [
        income({ personId: 'piotr', monthly: pln(8_200) }),
        business(20_000, 4_000, { tax: { form: 'linear' }, social: { kind: 'none' } }),
      ],
    });
    // 19% of the deposit, which fits in the higher limit of a business owner.
    expect(run('ikze', 10, { data, amount: 18_000 }).refund).toBe(pln(3_420));
  });

  it('offers unpaid loans, and no IKE or IKZE when the limits are not known', () => {
    const paid = { ...loan({ months: 12 }, '2020-01-05'), id: 'paid' };
    const data = family({ liability: [lease(), paid, loan()] });
    expect(simulationOptions(data, TODAY).map((option) => option.key)).toEqual(['loan:loan', 'ike', 'ikze', 'oki', 'fund', 'bonds', 'gold', 'savings']);
    expect(simulationOptions(data, '2031-01-10').map((option) => option.key)).not.toContain('ike');
    expect(simulate(data, '2031-01-10', pln(50_000), DEFAULT_ASSUMPTIONS).taxYear).toBe(2027);
  });

  it('adds up for every option of the demo family in every year', () => {
    const today = '2026-12-24';
    const simulation = simulate(demoHousehold(today), today, pln(50_000), DEFAULT_ASSUMPTIONS);
    expect(simulation.options.filter((option) => option.kind === 'loan').map((option) => (option.loan as Loan).name)).toEqual(['Kredyt hipoteczny', 'Kredyt gotówkowy']);
    for (const { key } of simulation.options) {
      for (let years = 0; years <= 30; years++) {
        const { value, growth, refund, costs } = simulation.run(key, years);
        expect(Math.abs(pln(50_000) + growth + refund - costs - value)).toBeLessThanOrEqual(3);
      }
    }
  });
});
