import { activeIn, businessYear, ikzeLimit, monthsOf } from './business';
import { yearOf, type IsoMonth } from './dates';
import type { Contribution, Income, Person } from './model';
import { round, roundToPln } from './money';
import { childCredit, personDeductions, zeroTaxMonths, type Reliefs } from './reliefs';
import type { TaxRules } from './taxRules';

export interface PersonTax {
  personId: string;
  /** Employment and other income taxed on the scale, before any deductions. */
  work: number;
  socialContributions: number;
  /** From employment and business together. */
  healthContribution: number;
  /** Pay and business revenue covered by the zero tax. */
  exempt: number;
  costs: number;
  businessRevenue: number;
  businessCosts: number;
  /** Social contributions of the business together with the labour fund. */
  businessContributions: number;
  businessHealth: number;
  /** The part of health contributions that lowers the linear or lump sum tax. */
  healthDeduction: number;
  ikzeDeduction: number;
  /** Everything else taken off the income: renovation, donations, rehabilitation and internet. */
  reliefDeduction: number;
  /** Income compared with the limit for the credit for one child. */
  limitIncome: number;
  /** Contributions up to which an unused child credit is paid out. */
  refundLimit: number;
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
  child: {
    credit: number;
    /** The part that lowers the scale tax. */
    used: number;
    /** The part paid out, because the tax was too low. */
    refund: number;
    overLimit: boolean;
  };
  /** Linear and lump sum tax on business. */
  businessTax: number;
  rentalTax: number;
  /** After the child credit. A refund of an unused credit is not a part of it, but `net` includes it. */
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

/** Kinds of income in the order in which something is taken off them. */
const FORMS = ['scale', 'linear', 'lump'] as const;
const EXEMPTED = ['employment', ...FORMS] as const;
type Exempted = Record<(typeof EXEMPTED)[number], number>;

/** Takes an amount off several pools, starting with one of them. Returns what was taken off each. */
function spread<T extends string>(amount: number, pools: Record<T, number>, order: readonly T[], first: T): Record<T, number> {
  const taken = Object.fromEntries(Object.keys(pools).map((key) => [key, 0])) as Record<T, number>;
  let left = amount;
  for (const key of new Set([first, ...order])) {
    taken[key] = Math.min(left, pools[key]);
    left -= taken[key];
  }
  return taken;
}

const total = (values: Record<string, number>) => Object.values(values).reduce((sum, value) => sum + value, 0);

function personTax(
  person: Person,
  incomes: Income[],
  contributions: Contribution[],
  reliefs: Reliefs,
  rules: TaxRules,
  deductIkze: boolean,
): PersonTax {
  const own = incomes.filter((income) => income.personId === person.id);
  const exemptMonths = zeroTaxMonths(person.id, reliefs, rules.year);
  /** Revenue that can be free of tax, before the yearly limit. */
  const exemptable: Exempted = { employment: 0, scale: 0, linear: 0, lump: 0 };
  const salaries: { month: IsoMonth; salary: number; social: number; cost: number }[] = [];
  let work = 0;
  let salaryToDate = 0;
  let health = 0;
  let others = 0;
  let rental = 0;

  for (const month of monthsOf(rules.year)) {
    const active = own.filter((income) => activeIn(income, month));
    const sum = (kind: Income['kind']) =>
      active.filter((income) => income.kind === kind).reduce((result, income) => result + income.monthly, 0);

    const salary = sum('employment');
    if (salary > 0) {
      const capped = Math.max(0, Math.min(salary, rules.contributionCap - salaryToDate));
      salaryToDate += salary;
      const social =
        percentOf(capped, rules.pensionRate) +
        percentOf(capped, rules.disabilityRate) +
        percentOf(salary, rules.sicknessRate);
      salaries.push({ month, salary, social, cost: Math.min(rules.monthlyEmploymentCosts, salary - social) });
      health += percentOf(salary - social, rules.healthRate);
      if (exemptMonths.employment.has(month)) exemptable.employment += salary;
    }
    if (exemptMonths.business.has(month)) {
      for (const income of active) if (income.kind === 'business') exemptable[income.business.tax.form] += income.monthly;
    }
    const other = sum('other');
    others += other;
    work += salary + other;
    rental += sum('rental');
  }

  /** Taxed pay: the exemption covers the first months it applies to, together with their contributions. */
  const employment = (exempt: number) => {
    let left = exempt;
    let taxed = 0;
    let social = 0;
    for (const item of salaries) {
      const free = exemptMonths.employment.has(item.month) ? Math.min(left, item.salary) : 0;
      left -= free;
      taxed += item.salary - free;
      social += round((item.social * (item.salary - free)) / item.salary);
    }
    // Yearly costs stay whole, but cannot be higher than the taxed pay.
    const costs = Math.min(salaries.reduce((sum, item) => sum + item.cost, 0), taxed);
    return { costs, beforeSocial: taxed - costs, income: Math.max(0, taxed - costs - social) };
  };

  const paidIn = contributions
    .filter((item) => item.personId === person.id && item.account === 'IKZE' && yearOf(item.date) === rules.year)
    .reduce((sum, item) => sum + item.amount, 0);
  const ikze = deductIkze ? Math.min(paidIn, ikzeLimit(person.id, incomes, rules)) : 0;

  const withExemption = (exempt: Exempted) => {
    const business = businessYear(own, rules, exempt);
    const pay = employment(exempt.employment);
    const taxable = pay.income + others;
    const taxed = {
      scale: Math.max(0, taxable + business.scaleIncome - business.scaleDeduction),
      linear: business.linearIncome,
      lump: business.lumpRevenue,
    };
    const donationIncome = pay.beforeSocial + others + business.scaleIncome + Math.max(0, business.lumpGross - exempt.lump);
    const given = personDeductions(person.id, reliefs.deduction, donationIncome, rules);
    const fromBusiness = Math.max(0, business.scaleIncome - business.scaleDeduction);

    /** Deducts from one kind of income first, and what is left from the others. */
    const taxes = (first: (typeof FORMS)[number], givenFirst: 'scale' | 'lump') => {
      const partly = spread(given.others, taxed, ['scale', 'lump'], givenFirst);
      const rest = { scale: taxed.scale - partly.scale, linear: taxed.linear, lump: taxed.lump - partly.lump };
      const fully = spread(ikze + given.renovation, rest, FORMS, first);
      const ikzeDeduction = Math.min(ikze, total(fully));
      const taxBase = roundToPln(rest.scale - fully.scale);
      const linearBase = roundToPln(rest.linear - fully.linear);
      const lump = business.lumpTax(partly.lump + fully.lump);
      const tax = roundToPln(scaleTax(taxBase, rules));
      return {
        exempt: total(exempt),
        costs: pay.costs,
        healthDeduction: business.healthDeduction,
        ikzeDeduction,
        reliefDeduction: total(partly) + total(fully) - ikzeDeduction,
        limitIncome: taxed.scale + business.linearBeforeHealth,
        taxBase,
        scaleTax: tax,
        businessScaleTax: fromBusiness > 0 ? round((tax * fromBusiness) / (taxable + fromBusiness)) : 0,
        linearBase,
        linearTax: roundToPln((linearBase * rules.business.linearRate) / 100),
        lumpBase: lump.base,
        lumpTax: lump.tax,
      };
    };
    return FORMS.flatMap((first) => [taxes(first, 'scale'), taxes(first, 'lump')]);
  };

  // The law lets a person choose what to lower first, so the cheapest way wins.
  const kinds = EXEMPTED.filter((kind) => exemptable[kind] > 0);
  const ways = (kinds.length > 0 ? kinds : [EXEMPTED[0]]).map((first) => spread(rules.reliefs.zeroTaxLimit, exemptable, EXEMPTED, first));
  const sum = (result: { scaleTax: number; linearTax: number; lumpTax: number }) => result.scaleTax + result.linearTax + result.lumpTax;
  const best = ways.flatMap(withExemption).reduce((a, b) => (sum(b) < sum(a) ? b : a));
  const business = businessYear(own, rules);
  const social = salaries.reduce((result, item) => result + item.social, 0);
  const rentalTax =
    (Math.min(rental, rules.rentalThreshold) * rules.rentalLowerRate) / 100 +
    (Math.max(0, rental - rules.rentalThreshold) * rules.rentalUpperRate) / 100;

  return {
    personId: person.id,
    work,
    socialContributions: social,
    healthContribution: health + business.health,
    businessRevenue: business.revenue,
    businessCosts: business.costs,
    businessContributions: business.contributions,
    businessHealth: business.health,
    ...best,
    refundLimit: social + health + business.scaleDeduction + business.scaleHealth,
    rental,
    rentalTax: roundToPln(rentalTax),
    excludesJoint: business.excludesJoint,
  };
}

export function calculateTax(input: {
  people: Person[];
  incomes: Income[];
  contributions: Contribution[];
  reliefs: Reliefs;
  rules: TaxRules;
  joint: boolean;
  deductIkze: boolean;
}): TaxResult {
  const { incomes, contributions, reliefs, rules, joint, deductIkze } = input;
  const people = input.people.map((person) => personTax(person, incomes, contributions, reliefs, rules, deductIkze));
  const sum = (pick: (person: PersonTax) => number) => people.reduce((total, person) => total + pick(person), 0);

  const separateScaleTax = sum((person) => person.scaleTax);
  const bases = people.map((person) => person.taxBase);
  const jointExcluded = people.length === 2 && people.some((person) => person.excludesJoint);
  const jointScaleTax = people.length === 2 && !jointExcluded ? householdScaleTax(bases, rules, true) : null;
  const together = joint && jointScaleTax !== null;
  const chosen = together ? jointScaleTax : separateScaleTax;
  // Parents can split the credit between them in any way, so it is counted against their tax together.
  const parents = people.filter((person) => reliefs.child.some((child) => child.parentIds.includes(person.personId)));
  const filing = together && parents.length > 0 ? people : parents;
  const ofFiling = (pick: (person: PersonTax) => number) => filing.reduce((result, person) => result + pick(person), 0);
  const { amount: credit, overLimit } = childCredit(
    parents.length > 0 ? reliefs.child : [],
    ofFiling((person) => person.limitIncome),
    rules,
  );
  const credited = together ? chosen : ofFiling((person) => person.scaleTax);
  const used = credited - roundToPln(Math.max(0, credited - credit));
  const refund = Math.min(Math.max(0, credit - credited), ofFiling((person) => person.refundLimit));
  const rentalTax = sum((person) => person.rentalTax);
  const businessTax = sum((person) => person.linearTax + person.lumpTax);
  const total = chosen - used + rentalTax + businessTax;
  const gross = sum((person) => person.work + person.rental + person.businessRevenue - person.businessCosts);

  return {
    people,
    separateScaleTax,
    jointScaleTax,
    jointExcluded,
    scaleTax: chosen,
    child: { credit, used, refund, overLimit },
    businessTax,
    rentalTax,
    total,
    gross,
    net: gross - sum((person) => person.socialContributions + person.businessContributions + person.healthContribution) - total + refund,
  };
}

/**
 * Take-home pay in one month: a share of the yearly result proportional to that month's income.
 * Business revenue and costs are exact, and only its taxes and contributions are shared out.
 * Gains from joint filing, IKZE, the child credit and deductions are left out, because they come back only after the yearly tax return.
 */
export function monthlyNet(people: Person[], incomes: Income[], reliefs: Reliefs, rules: TaxRules, month: IsoMonth): number {
  const active = incomes.filter((income) => activeIn(income, month));
  const monthly = { ...reliefs, deduction: [] };
  const net = people.reduce((total, person) => {
    const own = active.filter((income) => income.personId === person.id);
    const sum = (kinds: Income['kind'][]) =>
      own.filter((income) => kinds.includes(income.kind)).reduce((result, income) => result + income.monthly, 0);
    const work = sum(['employment', 'other']);
    const rental = sum(['rental']);
    const revenue = sum(['business']);
    const businesses = own.filter((income) => income.kind === 'business');
    const costs = businesses.reduce((result, income) => result + income.business.costs, 0);
    const year = personTax(person, incomes, [], monthly, rules, false);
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
