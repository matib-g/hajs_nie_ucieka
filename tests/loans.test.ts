import { describe, expect, it } from 'vitest';
import { balanceOn, leaseInstalments, leaseTotalCost, simulateLoan, type Plan } from '../src/core/loans';
import { lease, loan, pln } from './helpers';

const plan = (patch: Partial<Plan>): Plan => ({
  monthly: 0,
  once: 0,
  onceAfter: 12,
  from: '2026-12-31',
  effect: 'shorter',
  ...patch,
});

describe('examples from docs/specs/pierwsza-wersja.md', () => {
  it('repays 400 000 PLN in 300 equal instalments', () => {
    const result = simulateLoan(loan());
    expect(result.instalments[0]!.payment).toBe(pln(2827.12));
    expect(result.instalments).toHaveLength(300);
    expect(result.interest).toBe(pln(448_133.37));
    expect(result.end).toBe('2051-12-05');
  });

  it('shortens the loan with 500 PLN every month', () => {
    const result = simulateLoan(loan(), plan({ monthly: pln(500) }));
    expect(result.instalments).toHaveLength(208);
    expect(result.interest).toBe(pln(291_202.95));
  });

  it('shortens the loan with 50 000 PLN after the 12th instalment', () => {
    const result = simulateLoan(loan(), plan({ once: pln(50_000) }));
    expect(result.instalments).toHaveLength(225);
    expect(result.interest).toBe(pln(284_849.39));
  });

  it('lowers the instalment with 50 000 PLN after the 12th instalment', () => {
    const result = simulateLoan(loan(), plan({ once: pln(50_000), effect: 'lower' }));
    expect(result.instalments[12]!.payment).toBe(pln(2468.24));
    expect(result.instalments).toHaveLength(300);
    expect(result.interest).toBe(pln(394_776.1));
  });

  it('recalculates the instalment when the rate drops to 6%', () => {
    const rates = [
      { from: '2027-01-01', percent: 7 },
      { from: '2028-01-01', percent: 6 },
    ];
    const result = simulateLoan(loan({ rates }));
    expect(result.instalments[12]!.payment).toBe(pln(2583.77));
    expect(result.instalments).toHaveLength(300);
    expect(result.interest).toBe(pln(378_051.9));
  });

  it('repays with decreasing instalments', () => {
    const result = simulateLoan(loan({ payments: 'decreasing' }));
    expect(result.instalments[0]!.payment).toBe(pln(3666.66));
    expect(result.interest).toBe(pln(351_167.53));
    expect(result.instalments).toHaveLength(300);
  });

  it('adds up the lease', () => {
    expect(leaseTotalCost(lease())).toBe(pln(119_000));
    expect(leaseInstalments(lease()).at(-1)).toMatchObject({ payment: pln(3_800), balance: 0 });
  });
});

describe('edge cases', () => {
  it('never overpays more than the balance', () => {
    const result = simulateLoan(loan(), plan({ once: pln(9_000_000) }));
    expect(result.instalments).toHaveLength(12);
    expect(result.instalments.at(-1)!.balance).toBe(0);
  });

  it('handles 0% interest', () => {
    const free = loan({ principal: pln(1_000), months: 3, rates: [{ from: '2027-01-01', percent: 0 }] });
    const result = simulateLoan(free);
    expect(result.instalments.map((row) => row.payment)).toEqual([33334, 33334, 33332]);
    expect(result.interest).toBe(0);
  });

  it('always repays exactly the principal', () => {
    for (const payments of ['equal', 'decreasing'] as const) {
      for (const effect of ['shorter', 'lower'] as const) {
        const result = simulateLoan(loan({ payments }), plan({ monthly: pln(333), once: pln(12_345), effect }));
        const capital = result.instalments.reduce((sum, row) => sum + row.capital + row.overpayment, 0);
        expect(capital).toBe(pln(400_000));
        expect(result.instalments.at(-1)!.balance).toBe(0);
      }
    }
  });

  it('keeps the shorter term when the rate changes after an overpayment', () => {
    const rates = [
      { from: '2027-01-01', percent: 7 },
      { from: '2029-01-01', percent: 7.5 },
    ];
    const overpayments = [{ date: '2027-06-20', amount: pln(100_000), effect: 'shorter' as const }];
    const result = simulateLoan(loan({ rates, overpayments }));
    expect(result.instalments.length).toBeLessThan(200);
  });

  it('leaves instalments up to the plan start untouched', () => {
    const base = simulateLoan(loan());
    const result = simulateLoan(loan(), plan({ monthly: pln(500), from: '2028-01-05' }));
    expect(result.instalments.slice(0, 13)).toEqual(base.instalments.slice(0, 13));
    expect(result.instalments[13]!.overpayment).toBe(pln(500));
  });

  it('counts a recorded overpayment from its own date', () => {
    const paid = loan({ overpayments: [{ date: '2027-01-20', amount: pln(10_000), effect: 'shorter' }] });
    const after = balanceOn(paid, '2027-01-20');
    expect(balanceOn(paid, '2027-01-19') - after).toBe(pln(10_000));
    expect(balanceOn(paid, '2026-12-20')).toBe(pln(400_000));
    expect(balanceOn(paid, '2060-01-01')).toBe(0);
  });
});
