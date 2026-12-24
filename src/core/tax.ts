import { activeIn, businessYear, ikzeLimit, monthsOf } from './business';
import { yearOf, type IsoMonth } from './dates';
import type { Contribution, Income, Person } from './model';
import { round, roundToPln } from './money';
import type { TaxRules } from './taxRules';

export interface PersonTax {
  personId: string;
  /** Employment and other income taxed on the scale, before any deductions. */
  work: number;
  socialContributions: number;
  /** From employment and business together. */
  healthContribution: number;
  costs: number;
  businessRevenue: number;
  businessCosts: number;
  /** Social contributions of the business together with the labour fund. */
  businessContributions: number;
  businessHealth: number;
  /** The part of health contributions that lowers the linear or lump sum tax. */
  healthDeduction: number;
  ikzeDeduction: number;
  taxBase: number;
  /** Scale tax if this person files alone. */
  scaleTax: number;
  /** The part of the scale tax that comes from the business. */
  businessScaleTax: number;
  linearBase: number;
  linearTax: number;
  lumpBase: number;
  lumpTax: number;
  rental: number;
  rentalTax: number;
  excludesJoint: boolean;
}

export interface TaxResult {
  people: PersonTax[];
  separateScaleTax: number;
  /** Null when the household is not exactly two people or the law rules a joint return out. */
  jointScaleTax: number | null;
  /** Two people who cannot file jointly because of the linear tax or the lump sum. */
  jointExcluded: boolean;
  scaleTax: number;
  /** Linear and lump sum tax on business. */
  businessTax: number;
  rentalTax: number;
  total: number;
  /** All income, with business counted after its costs. */
  gross: number;
  net: number;
}

const percentOf = (amount: number, percent: number) => round((amount * percent) / 100);

export function scaleTax(base: number, rules: TaxRules): number {
  const lower = (Math.min(base, rules.threshold) * rules.lowerRate) / 100;
  const upper = (Math.max(0, base - rules.threshold) * rules.upperRate) / 100;
  return Math.max(0, lower + upper - rules.taxReduction);
}

/** Scale tax of the whole household: everyone alone, or a couple filing jointly. */
export function householdScaleTax(bases: number[], rules: TaxRules, joint: boolean): number {
  if (joint && bases.length === 2) return roundToPln(2 * scaleTax(roundToPln((bases[0]! + bases[1]!) / 2), rules));
  return bases.reduce((total, base) => total + roundToPln(scaleTax(base, rules)), 0);
}

function personTax(
  person: Person,
  incomes: Income[],
  contributions: Contribution[],
  rules: TaxRules,
  deductIkze: boolean,
): PersonTax {
  const own = incomes.filter((income) => income.personId === person.id);
  const business = businessYear(own, rules);
  let work = 0;
  let salaryToDate = 0;
  let social = 0;
  let health = 0;
  let costs = 0;
  let taxable = 0;
  let rental = 0;

  for (const month of monthsOf(rules.year)) {
    const active = own.filter((income) => activeIn(income, month));
    const sum = (kind: Income['kind']) =>
      active.filter((income) => income.kind === kind).reduce((total, income) => total + income.monthly, 0);

    const salary = sum('employment');
    if (salary > 0) {
      const capped = Math.max(0, Math.min(salary, rules.contributionCap - salaryToDate));
      salaryToDate += salary;
      const contributionsPaid =
        percentOf(capped, rules.pensionRate) +
        percentOf(capped, rules.disabilityRate) +
        percentOf(salary, rules.sicknessRate);
      const cost = Math.min(rules.monthlyEmploymentCosts, salary - contributionsPaid);
      social += contributionsPaid;
      health += percentOf(salary - contributionsPaid, rules.healthRate);
      costs += cost;
      taxable += salary - contributionsPaid - cost;
    }
    const other = sum('other');
    taxable += other;
    work += salary + other;
    rental += sum('rental');
  }

  const paidIn = contributions
    .filter((item) => item.personId === person.id && item.account === 'IKZE' && yearOf(item.date) === rules.year)
    .reduce((total, item) => total + item.amount, 0);
  const onScale = Math.max(0, taxable + business.scaleIncome - business.scaleDeduction);
  const taxed = { scale: onScale, linear: business.linearIncome, lump: business.lumpRevenue };
  const allowance = deductIkze ? Math.min(paidIn, ikzeLimit(person.id, incomes, rules)) : 0;
  /** Deducts IKZE from one kind of income first, and what is left from the others. */
  const taxes = (first: keyof typeof taxed) => {
    let left = allowance;
    const deducted = { scale: 0, linear: 0, lump: 0 };
    for (const key of new Set([first, 'scale', 'linear', 'lump'] as const)) {
      deducted[key] = Math.min(left, taxed[key]);
      left -= deducted[key];
    }
    const taxBase = roundToPln(taxed.scale - deducted.scale);
    const linearBase = roundToPln(taxed.linear - deducted.linear);
    const lump = business.lumpTax(deducted.lump);
    return {
      ikzeDeduction: allowance - left,
      taxBase,
      scaleTax: roundToPln(scaleTax(taxBase, rules)),
      linearBase,
      linearTax: roundToPln((linearBase * rules.business.linearRate) / 100),
      lumpBase: lump.base,
      lumpTax: lump.tax,
    };
  };
  const sum = (result: ReturnType<typeof taxes>) => result.scaleTax + result.linearTax + result.lumpTax;
  const best = (['scale', 'linear', 'lump'] as const).map(taxes).reduce((a, b) => (sum(b) < sum(a) ? b : a));
  const fromBusiness = Math.max(0, business.scaleIncome - business.scaleDeduction);
  const rentalTax =
    (Math.min(rental, rules.rentalThreshold) * rules.rentalLowerRate) / 100 +
    (Math.max(0, rental - rules.rentalThreshold) * rules.rentalUpperRate) / 100;

  return {
    personId: person.id,
    work,
    socialContributions: social,
    healthContribution: health + business.health,
    costs,
    businessRevenue: business.revenue,
    businessCosts: business.costs,
    businessContributions: business.contributions,
    businessHealth: business.health,
    healthDeduction: business.healthDeduction,
    ...best,
    businessScaleTax: fromBusiness > 0 ? round((best.scaleTax * fromBusiness) / (taxable + fromBusiness)) : 0,
    rental,
    rentalTax: roundToPln(rentalTax),
    excludesJoint: business.excludesJoint,
  };
}

export function calculateTax(input: {
  people: Person[];
  incomes: Income[];
  contributions: Contribution[];
  rules: TaxRules;
  joint: boolean;
  deductIkze: boolean;
}): TaxResult {
  const { incomes, contributions, rules, joint, deductIkze } = input;
  const people = input.people.map((person) => personTax(person, incomes, contributions, rules, deductIkze));
  const sum = (pick: (person: PersonTax) => number) => people.reduce((total, person) => total + pick(person), 0);

  const separateScaleTax = sum((person) => person.scaleTax);
  const bases = people.map((person) => person.taxBase);
  const jointExcluded = people.length === 2 && people.some((person) => person.excludesJoint);
  const jointScaleTax = people.length === 2 && !jointExcluded ? householdScaleTax(bases, rules, true) : null;
  const chosen = joint && jointScaleTax !== null ? jointScaleTax : separateScaleTax;
  const rentalTax = sum((person) => person.rentalTax);
  const businessTax = sum((person) => person.linearTax + person.lumpTax);
  const total = chosen + rentalTax + businessTax;
  const gross = sum((person) => person.work + person.rental + person.businessRevenue - person.businessCosts);

  return {
    people,
    separateScaleTax,
    jointScaleTax,
    jointExcluded,
    scaleTax: chosen,
    businessTax,
    rentalTax,
    total,
    gross,
    net: gross - sum((person) => person.socialContributions + person.businessContributions + person.healthContribution) - total,
  };
}

/**
 * Take-home pay in one month: a share of the yearly result proportional to that month's income.
 * Business revenue and costs are exact, and only its taxes and contributions are shared out.
 * Gains from joint filing and IKZE are left out, because they come back only after the yearly tax return.
 */
export function monthlyNet(people: Person[], incomes: Income[], rules: TaxRules, month: IsoMonth): number {
  const active = incomes.filter((income) => activeIn(income, month));
  const net = people.reduce((total, person) => {
    const own = active.filter((income) => income.personId === person.id);
    const sum = (kinds: Income['kind'][]) =>
      own.filter((income) => kinds.includes(income.kind)).reduce((result, income) => result + income.monthly, 0);
    const work = sum(['employment', 'other']);
    const rental = sum(['rental']);
    const revenue = sum(['business']);
    const businesses = own.filter((income) => income.kind === 'business');
    const costs = businesses.reduce((result, income) => result + income.business.costs, 0);
    const year = personTax(person, incomes, [], rules, false);
    const workNet =
      year.work - year.socialContributions - (year.healthContribution - year.businessHealth) - (year.scaleTax - year.businessScaleTax);
    const rentalNet = year.rental - year.rentalTax;
    // Contributions are due even without any revenue. Then every month carries the same part.
    const businessShare = () =>
      year.businessRevenue > 0
        ? revenue / year.businessRevenue
        : 1 / monthsOf(rules.year).filter((key) => incomes.some((income) => income.kind === 'business' && income.personId === person.id && activeIn(income, key))).length;
    const levies = year.businessContributions + year.businessHealth + year.businessScaleTax + year.linearTax + year.lumpTax;
    return (
      total +
      (work > 0 ? (workNet * work) / year.work : 0) +
      (rental > 0 ? (rentalNet * rental) / year.rental : 0) +
      (businesses.length > 0 ? revenue - costs - levies * businessShare() : 0)
    );
  }, 0);
  return round(net);
}
