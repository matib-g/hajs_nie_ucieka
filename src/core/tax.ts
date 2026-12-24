import { dayInMonth, yearOf, type IsoMonth } from './dates';
import type { Contribution, Income, Person } from './model';
import { round, roundToPln } from './money';
import type { TaxRules } from './taxRules';

export interface PersonTax {
  personId: string;
  /** Employment and other income taxed on the scale, before any deductions. */
  work: number;
  socialContributions: number;
  healthContribution: number;
  costs: number;
  ikzeDeduction: number;
  taxBase: number;
  /** Scale tax if this person files alone. */
  scaleTax: number;
  rental: number;
  rentalTax: number;
}

export interface TaxResult {
  people: PersonTax[];
  separateScaleTax: number;
  /** Null when the household is not exactly two people. */
  jointScaleTax: number | null;
  scaleTax: number;
  rentalTax: number;
  total: number;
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

/** An income counts for a whole month when it is active on any day of that month. */
export function activeIn(income: Income, month: IsoMonth): boolean {
  return income.from <= dayInMonth(month, 31) && (income.to === null || income.to >= `${month}-01`);
}

function personTax(
  person: Person,
  incomes: Income[],
  contributions: Contribution[],
  rules: TaxRules,
  deductIkze: boolean,
): PersonTax {
  const own = incomes.filter((income) => income.personId === person.id && income.monthly > 0);
  let work = 0;
  let salaryToDate = 0;
  let social = 0;
  let health = 0;
  let costs = 0;
  let taxable = 0;
  let rental = 0;

  for (let month = 1; month <= 12; month++) {
    const key = `${rules.year}-${String(month).padStart(2, '0')}`;
    const active = own.filter((income) => activeIn(income, key));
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
  const ikzeDeduction = deductIkze ? Math.min(paidIn, rules.ikzeLimit, taxable) : 0;
  const taxBase = roundToPln(taxable - ikzeDeduction);
  const rentalTax =
    (Math.min(rental, rules.rentalThreshold) * rules.rentalLowerRate) / 100 +
    (Math.max(0, rental - rules.rentalThreshold) * rules.rentalUpperRate) / 100;

  return {
    personId: person.id,
    work,
    socialContributions: social,
    healthContribution: health,
    costs,
    ikzeDeduction,
    taxBase,
    scaleTax: roundToPln(scaleTax(taxBase, rules)),
    rental,
    rentalTax: roundToPln(rentalTax),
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
  const jointScaleTax = people.length === 2 ? householdScaleTax(bases, rules, true) : null;
  const chosen = joint && jointScaleTax !== null ? jointScaleTax : separateScaleTax;
  const rentalTax = sum((person) => person.rentalTax);
  const total = chosen + rentalTax;
  const gross = sum((person) => person.work + person.rental);

  return {
    people,
    separateScaleTax,
    jointScaleTax,
    scaleTax: chosen,
    rentalTax,
    total,
    gross,
    net: gross - sum((person) => person.socialContributions + person.healthContribution) - total,
  };
}

/**
 * Take-home pay in one month: a share of the yearly result proportional to that month's income.
 * Gains from joint filing and IKZE are left out, because they come back only after the yearly tax return.
 */
export function monthlyNet(people: Person[], incomes: Income[], rules: TaxRules, month: IsoMonth): number {
  const active = incomes.filter((income) => activeIn(income, month));
  const net = people.reduce((total, person) => {
    const own = active.filter((income) => income.personId === person.id);
    const rental = own.filter((income) => income.kind === 'rental').reduce((sum, income) => sum + income.monthly, 0);
    const work = own.reduce((sum, income) => sum + income.monthly, 0) - rental;
    const year = personTax(person, incomes, [], rules, false);
    const workNet = year.work - year.socialContributions - year.healthContribution - year.scaleTax;
    const rentalNet = year.rental - year.rentalTax;
    return total + (work > 0 ? (workNet * work) / year.work : 0) + (rental > 0 ? (rentalNet * rental) / year.rental : 0);
  }, 0);
  return round(net);
}
