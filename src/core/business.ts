/**
 * Contributions and taxable amounts of a one-person business.
 * The rules and worked examples are in docs/specs/dzialalnosc-gospodarcza.md.
 */
import { dayInMonth, type IsoMonth } from './dates';
import type { Business, Income } from './model';
import { round, roundToPln } from './money';
import type { BusinessRules, TaxRules } from './taxRules';

const percentOf = (amount: number, percent: number) => round((amount * percent) / 100);

/** An income counts for a whole month when it is active on any day of that month. */
export function activeIn(income: Income, month: IsoMonth): boolean {
  return income.from <= dayInMonth(month, 31) && (income.to === null || income.to >= `${month}-01`);
}

export const monthsOf = (year: number): IsoMonth[] =>
  Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);

/** People who run a business in a given year may pay more into IKZE. */
export function ikzeLimit(personId: string, incomes: Income[], rules: TaxRules): number {
  const business = incomes.filter((income) => income.kind === 'business' && income.personId === personId);
  const active = monthsOf(rules.year).some((month) => business.some((income) => activeIn(income, month)));
  return active ? rules.business.ikzeLimit : rules.ikzeLimit;
}

/** The base stays between the reduced and the full one, as the law requires for lower contributions. */
export function contributionBase({ social }: Business['business'], rules: BusinessRules): number {
  if (social.kind === 'custom') return Math.min(rules.fullBase, Math.max(rules.reducedBase, social.base));
  return { none: 0, reduced: rules.reducedBase, full: rules.fullBase }[social.kind];
}

/** Monthly contributions. The labour fund is separate, because it is a cost and not a deduction. */
export function socialContributions(base: number, sickness: boolean, rules: BusinessRules): { social: number; labourFund: number } {
  return {
    social:
      percentOf(base, rules.pensionRate) +
      percentOf(base, rules.disabilityRate) +
      percentOf(base, rules.accidentRate) +
      (sickness ? percentOf(base, rules.sicknessRate) : 0),
    labourFund: base >= rules.minimumWage ? percentOf(base, rules.labourFundRate) : 0,
  };
}

export type Form = Business['business']['tax']['form'];

/** One person's businesses taxed in the same way, summed over a year. */
class YearOfForm {
  revenue = 0;
  costs = 0;
  social = 0;
  labourFund = 0;
  activeMonths = 0;
  minimumHealth = 0;
  /** Revenue by lump sum rate. */
  readonly byRate = new Map<number, number>();

  /** Income after costs and social contributions, never a loss. Health contributions depend on it. */
  get income(): number {
    return this.incomeWithout(0);
  }

  /** The same income when a part of the revenue is free of tax. Costs and contributions still count in full. */
  incomeWithout(exempt: number): number {
    return Math.max(0, this.revenue - exempt - this.costs - this.labourFund - this.social);
  }
}

export interface BusinessYear {
  revenue: number;
  costs: number;
  /** Social contributions together with the labour fund. */
  contributions: number;
  health: number;
  /** The part of health contributions due from income taxed on the scale. */
  scaleHealth: number;
  /** The part of health contributions that lowers the linear or lump sum tax. */
  healthDeduction: number;
  /** Income taxed on the scale together with a salary, and the contributions that lower it. */
  scaleIncome: number;
  scaleDeduction: number;
  linearIncome: number;
  /** Linear income before health contributions. */
  linearBeforeHealth: number;
  /** Revenue in the lump sum form, before anything is taken off. */
  lumpGross: number;
  /** Revenue taxed with the lump sum, after deductions. */
  lumpRevenue: number;
  /** Lump sum tax after deducting some more from that revenue. */
  lumpTax(deduction: number): { base: number; tax: number };
  /** The linear tax and the lump sum rule out a joint tax return. */
  excludesJoint: boolean;
}

const NOTHING_EXEMPT: Record<Form, number> = { scale: 0, linear: 0, lump: 0 };

/** `exempt` is revenue free of tax in each form. It never changes the contributions. */
export function businessYear(incomes: Income[], rules: TaxRules, exempt = NOTHING_EXEMPT): BusinessYear {
  const businesses = incomes.filter((income) => income.kind === 'business');
  const law = rules.business;
  const forms: Record<Form, YearOfForm> = { scale: new YearOfForm(), linear: new YearOfForm(), lump: new YearOfForm() };

  monthsOf(rules.year).forEach((month, index) => {
    const active = businesses.filter((income) => activeIn(income, month));
    for (const { monthly, business } of active) {
      const form = forms[business.tax.form];
      form.revenue += monthly;
      form.costs += business.costs;
      if (business.tax.form === 'lump') form.byRate.set(business.tax.rate, (form.byRate.get(business.tax.rate) ?? 0) + monthly);
    }
    for (const name of new Set(active.map((income) => income.business.tax.form))) {
      forms[name].activeMonths += 1;
      forms[name].minimumHealth += index === 0 ? law.minimumHealth.january : law.minimumHealth.later;
    }
    // Social contributions are paid once, no matter how many businesses a person runs.
    const [payer] = active.sort((a, b) => contributionBase(b.business, law) - contributionBase(a.business, law));
    if (!payer) return;
    const { social, labourFund } = socialContributions(contributionBase(payer.business, law), payer.business.sickness, law);
    forms[payer.business.tax.form].social += social;
    forms[payer.business.tax.form].labourFund += labourFund;
  });

  const { scale, linear, lump } = forms;
  const scaleHealth = Math.max(percentOf(scale.income, law.scaleHealthRate), scale.minimumHealth);
  const linearHealth = Math.max(percentOf(linear.income, law.linearHealthRate), linear.minimumHealth);
  const lumpAfterSocial = Math.max(0, lump.revenue - lump.social);
  const lumpHealth = lump.activeMonths * law.lumpHealth.find((step) => lumpAfterSocial <= step.upTo)!.amount;
  const linearBeforeHealth = linear.incomeWithout(exempt.linear);
  const linearDeduction = Math.min(linearHealth, law.linearHealthLimit, linearBeforeHealth);
  const lumpTaxed = Math.max(0, lumpAfterSocial - exempt.lump);
  const lumpDeduction = Math.min(percentOf(lumpHealth, law.lumpHealthDeduction), lumpTaxed);
  const lumpRevenue = lumpTaxed - lumpDeduction;
  const sum = (pick: (form: YearOfForm) => number) => pick(scale) + pick(linear) + pick(lump);

  return {
    revenue: sum((form) => form.revenue),
    costs: sum((form) => form.costs),
    contributions: sum((form) => form.social + form.labourFund),
    health: scaleHealth + linearHealth + lumpHealth,
    healthDeduction: linearDeduction + lumpDeduction,
    scaleHealth,
    scaleIncome: Math.max(0, scale.revenue - exempt.scale - scale.costs - scale.labourFund),
    scaleDeduction: scale.social,
    linearIncome: linearBeforeHealth - linearDeduction,
    linearBeforeHealth,
    lumpGross: lump.revenue,
    lumpRevenue,
    lumpTax(deduction) {
      const left = lump.revenue > 0 ? Math.max(0, lumpRevenue - deduction) / lump.revenue : 0;
      // With several rates, deductions are split in proportion to revenue.
      const parts = [...lump.byRate].map(([rate, revenue]) => ({ rate, base: roundToPln(revenue * left) }));
      return {
        base: parts.reduce((total, part) => total + part.base, 0),
        tax: roundToPln(parts.reduce((total, part) => total + (part.base * part.rate) / 100, 0)),
      };
    },
    excludesJoint: linear.revenue + linear.costs + lump.revenue > 0,
  };
}
