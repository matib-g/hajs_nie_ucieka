import { yearOf } from './dates';
import { ikzeLimit } from './business';
import type { Household } from './model';
import { round } from './money';
import type { TaxRules } from './taxRules';

export interface Limit {
  paid: number;
  limit: number;
  left: number;
}

export function contributionLimit(
  data: Pick<Household, 'contribution' | 'income'>,
  personId: string,
  account: 'IKE' | 'IKZE',
  rules: TaxRules,
): Limit {
  const paid = data.contribution
    .filter((item) => item.personId === personId && item.account === account && yearOf(item.date) === rules.year)
    .reduce((sum, item) => sum + item.amount, 0);
  const limit = account === 'IKE' ? rules.ikeLimit : ikzeLimit(personId, data.income, rules);
  return { paid, limit, left: Math.max(0, limit - paid) };
}

/** OKI is taxed on the average yearly value of the assets, not on the profit. */
export function okiTax(
  average: { investment: number; savings: number; other: number },
  rules: NonNullable<TaxRules['oki']>,
): { exempt: number; base: number; tax: number } {
  const savings = Math.min(average.savings, rules.savingsExemption);
  const exempt = Math.min(average.investment + savings, rules.exemption);
  const base = average.investment + average.savings + average.other - exempt;
  return { exempt, base, tax: round((base * rules.rate) / 100) };
}
