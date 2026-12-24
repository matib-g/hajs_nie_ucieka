/**
 * Tax reliefs: the child credit, the zero tax and deductions from income.
 * The rules and worked examples are in docs/specs/ulgi-podatkowe.md.
 */
import { monthsOf } from './business';
import { endOfMonth, monthOf, shiftMonths, type IsoDate, type IsoMonth } from './dates';
import type { Child, Deduction, Household } from './model';
import { round } from './money';
import type { TaxRules } from './taxRules';

export type Reliefs = Pick<Household, 'child' | 'zeroTax' | 'deduction'>;

export const NO_RELIEFS: Reliefs = { child: [], zeroTax: [], deduction: [] };

/** Children after this age no longer count, even when they study. */
const ADULT = 18;
const LAST_STUDENT_AGE = 25;
const YOUNG_AGE = 26;
const RETURN_YEARS = 4;
const LARGE_FAMILY = 4;

const birthday = (birthDate: IsoDate, age: number) => shiftMonths(birthDate, age * 12);

/** The months of birth, of the 18th and of the 25th birthday all count in full. */
export function childCounts(child: Child, month: IsoMonth): boolean {
  if (monthOf(child.birthDate) > month) return false;
  if (child.disabled || month <= monthOf(birthday(child.birthDate, ADULT))) return true;
  return child.studyUntil !== null && month <= monthOf(child.studyUntil) && month <= monthOf(birthday(child.birthDate, LAST_STUDENT_AGE));
}

export interface ChildCredit {
  /** The credit for the whole year, before it is compared with the tax. */
  amount: number;
  /** One healthy child gives no credit when the parents earn too much. */
  overLimit: boolean;
}

/** `income` is the yearly income of all the parents, compared with the limit for one child. */
export function childCredit(children: Child[], income: number, rules: TaxRules): ChildCredit {
  const months = monthsOf(rules.year).map((month) => children.filter((child) => childCounts(child, month)));
  const rates = rules.reliefs.child;
  const amount = months.reduce(
    (total, counted) => total + counted.reduce((sum, _, index) => sum + rates[Math.min(index, rates.length - 1)]!, 0),
    0,
  );
  const limited = months.every((counted) => counted.length <= 1 && counted.every((child) => !child.disabled));
  const overLimit = amount > 0 && limited && income > rules.reliefs.oneChildIncomeLimit;
  return { amount: overLimit ? 0 : amount, overLimit };
}

/** Every parent of at least four children has the zero tax for the whole year, even if the fourth was born in December. */
export function isLargeFamily(personId: string, children: Child[], year: number): boolean {
  const own = children.filter((child) => child.parentIds.includes(personId));
  return monthsOf(year).some((month) => own.filter((child) => childCounts(child, month)).length >= LARGE_FAMILY);
}

/** Pay is assumed to arrive on the last day of the month, which decides about months with a birthday. */
export function zeroTaxMonths(personId: string, reliefs: Reliefs, year: number): { employment: Set<IsoMonth>; business: Set<IsoMonth> } {
  const months = monthsOf(year);
  const own = reliefs.zeroTax.filter((item) => item.personId === personId);
  const large = isLargeFamily(personId, reliefs.child, year);
  const business = months.filter(
    (month) =>
      large ||
      own.some(
        (item) =>
          (item.kind === 'return' && year >= item.firstYear && year < item.firstYear + RETURN_YEARS) ||
          (item.kind === 'senior' && endOfMonth(month) >= item.from),
      ),
  );
  const young = months.filter((month) =>
    own.some((item) => item.kind === 'young' && endOfMonth(month) <= birthday(item.birthDate, YOUNG_AGE)),
  );
  return { employment: new Set([...business, ...young]), business: new Set(business) };
}

/** The last day of the zero tax for the young. */
export const youngUntil = (birthDate: IsoDate): IsoDate => birthday(birthDate, YOUNG_AGE);
export const returnUntil = (firstYear: number): number => firstYear + RETURN_YEARS - 1;

/** Internet costs can be deducted in two years in a row, once in a lifetime. */
export function internetAllowed(personId: string, deductions: Deduction[], rules: TaxRules): boolean {
  const earlier = deductions.filter((item) => item.personId === personId && item.kind === 'internet' && item.year < rules.year);
  return earlier.length === 0 ? rules.reliefs.internetOpen : earlier.every((item) => item.year === rules.year - 1);
}

export interface PersonDeductions {
  /** Lowers income in every form of taxation. */
  renovation: number;
  /** Donations, rehabilitation and internet. They never lower the linear tax. */
  others: number;
}

/** `income` is what donations are compared with: income on the scale and revenue taxed with the lump sum. */
export function personDeductions(personId: string, deductions: Deduction[], income: number, rules: TaxRules): PersonDeductions {
  const law = rules.reliefs;
  const sum = (kind: Deduction['kind']) =>
    deductions
      .filter((item) => item.personId === personId && item.year === rules.year && item.kind === kind)
      .reduce((total, item) => total + item.amount, 0);
  const internet = internetAllowed(personId, deductions, rules) ? Math.min(sum('internet'), law.internetLimit) : 0;
  return {
    renovation: Math.min(sum('renovation'), law.renovationLimit),
    others: Math.min(sum('donation'), round((income * law.donationPercent) / 100)) + sum('rehabilitation') + internet,
  };
}
