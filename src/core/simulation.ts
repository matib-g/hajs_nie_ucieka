/**
 * "I have X PLN": what one amount turns into after some years, for each way to use it.
 * The rules and worked examples are in docs/specs/symulacja.md.
 */
import { shiftMonths, yearOf, type IsoDate } from './dates';
import { balanceOn, rateOn, simulateLoan } from './loans';
import type { Contribution, Household, Loan } from './model';
import { round } from './money';
import { assetValueOn, eventsOf } from './portfolio';
import { contributionLimit, okiTax } from './retirement';
import { calculateTax, householdScaleTax } from './tax';
import { TAX_YEARS, taxRules, type TaxRules } from './taxRules';

/** Plain percents per year, unless said otherwise. */
export interface Assumptions {
  fund: number;
  gold: number;
  /** Lost between the purchase and the sale price of gold, once. */
  goldCost: number;
  bonds: number;
  savings: number;
  inflation: number;
  /** Whether the fund counts towards the OKI exemption. A global one does not. */
  okiExempt: boolean;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  fund: 7,
  gold: 4,
  goldCost: 5,
  bonds: 5,
  savings: 3,
  inflation: 3,
  okiExempt: false,
};

export const MAX_YEARS = 30;

/** Ten-year bonds: 3 PLN from every 100 PLN when redeemed early. */
const BOND_YEARS = 10;
const BOND_FEE = 0.03;

export type Kind = 'loan' | 'ike' | 'ikze' | 'oki' | 'fund' | 'bonds' | 'gold' | 'savings';

export interface Option {
  /** The kind, or `loan:<id>`. */
  key: string;
  kind: Kind;
  loan?: Loan;
  /** What still fits in this year's IKE or IKZE limit of the whole family. */
  limit?: number;
}

export interface Outcome {
  key: string;
  /** Left after all taxes and costs: amount + growth + refund - costs. */
  value: number;
  /** Growth in value, interest, or loan interest that is never charged. */
  growth: number;
  /** Income tax returned because of an IKZE deposit. */
  refund: number;
  costs: number;
  /** The part that did not fit in the limit or was more than the loan. */
  rest: number;
  /** Left when IKE or IKZE is closed before the required age. */
  early: number | null;
  /** Loans that get the money left over from the chosen one. */
  nextLoans: string[];
}

export interface Simulation {
  amount: number;
  assumptions: Assumptions;
  options: Option[];
  /** The year of the tax rules used for all later years. */
  taxYear: number;
  /** The first year in which OKI exists. */
  okiYear: number;
  run(key: string, years: number, changes?: Partial<Assumptions>): Outcome;
}

/** Options with a result that does not depend on market prices. */
export const isSteady = (kind: Kind) => kind === 'loan' || kind === 'bonds' || kind === 'savings';

export function simulationOptions(data: Household, today: IsoDate): Option[] {
  const loans = data.liability
    .filter((item): item is Loan => item.kind !== 'lease' && simulateLoan(item).end > today)
    .sort((a, b) => balanceOn(b, today) - balanceOn(a, today))
    .map((loan): Option => ({ key: `loan:${loan.id}`, kind: 'loan', loan }));
  // A limit is never guessed from another year.
  const rules = taxRules(yearOf(today));
  const limit = (account: 'IKE' | 'IKZE') =>
    limits(data, account, rules!).reduce((sum, item) => sum + item.left, 0);
  const accounts: Option[] = rules
    ? [
        { key: 'ike', kind: 'ike', limit: limit('IKE') },
        { key: 'ikze', kind: 'ikze', limit: limit('IKZE') },
      ]
    : [];
  const others = (['oki', 'fund', 'bonds', 'gold', 'savings'] as const).map((kind): Option => ({ key: kind, kind }));
  return [...loans, ...accounts, ...others];
}

/** Without any people entered, one person's full limit is assumed. */
function limits(data: Household, account: 'IKE' | 'IKZE', rules: TaxRules): { personId: string | null; left: number }[] {
  if (data.person.length === 0) return [{ personId: null, left: account === 'IKE' ? rules.ikeLimit : rules.ikzeLimit }];
  return data.person.map((person) => ({
    personId: person.id,
    left: contributionLimit(data, person.id, account, rules).left,
  }));
}

/** A savings account that pays interest monthly and takes the tax at once. */
class Savings {
  balance = 0;
  interest = 0;
  tax = 0;
  constructor(
    private readonly rate: number,
    private readonly taxRate: number,
  ) {}
  month(deposit = 0): void {
    const interest = (this.balance * this.rate) / 1200;
    const tax = Math.max(0, interest) * this.taxRate;
    this.interest += interest;
    this.tax += tax;
    this.balance += interest - tax + deposit;
  }
}

/** Money by month from today: index 0 is today, 1 is the month after. */
type Flow = number[];

interface Overpaid {
  /** What the bank did not take, and money that no longer has to be paid to it. */
  free: Flow;
  /** Interest that is not charged. */
  saved: Flow;
}

/** Overpays a loan with a stream of money and shortens it. */
function overpay(loan: Loan, money: Flow, today: IsoDate): Overpaid {
  const overpayments = money.flatMap((amount, month) =>
    amount > 0 ? [{ date: shiftMonths(today, month), amount, effect: 'shorter' as const }] : [],
  );
  const base = simulateLoan(loan).instalments;
  const planned = simulateLoan({ ...loan, loan: { ...loan.loan, overpayments: [...loan.loan.overpayments, ...overpayments] } }).instalments;
  /** Our money that the bank took with each instalment. */
  const taken = base.map((row, index) => Math.max(0, (planned[index]?.overpayment ?? 0) - row.overpayment));
  const free: Flow = [];
  const saved: Flow = [];
  const add = (flow: Flow, month: number, amount: number) => {
    while (flow.length <= month) flow.push(0);
    flow[month]! += amount;
  };

  // An overpayment belongs to the last instalment before it, or to the first one.
  let current = 0;
  money.forEach((amount, month) => {
    const date = shiftMonths(today, month);
    while (current + 1 < base.length && base[current + 1]!.date <= date) current++;
    const part = Math.min(Math.max(0, amount), taken[current]!);
    taken[current]! -= part;
    add(free, month, amount - part);
  });

  let month = 1;
  base.forEach((row, index) => {
    if (row.date <= today) return;
    while (shiftMonths(today, month) < row.date) month++;
    const plan = planned[index];
    // Overpayments already on the list are smaller when the loan ends sooner.
    const cancelled = Math.max(0, row.overpayment - (plan?.overpayment ?? 0));
    add(free, month, row.payment - (plan?.payment ?? 0) + cancelled);
    add(saved, month, row.interest - (plan?.interest ?? 0));
  });
  return { free, saved };
}

interface Raw {
  growth: number;
  refund?: number;
  costs: number;
  rest?: number;
  early?: number;
  nextLoans?: string[];
}

export function simulate(data: Household, today: IsoDate, amount: number, assumptions: Assumptions): Simulation {
  const options = simulationOptions(data, today);
  const taxYear = TAX_YEARS.includes(yearOf(today)) ? yearOf(today) : TAX_YEARS.at(-1)!;
  const rules = taxRules(taxYear)!;
  const okiYear = rules.oki ? taxYear : TAX_YEARS.find((year) => taxRules(year)!.oki)!;
  const oki = taxRules(okiYear)!.oki!;
  const gainsRate = rules.capitalGainsRate / 100;
  /** Loan plans do not depend on market assumptions, so a break-even search can reuse them. */
  const overpaid = new Map<string, Overpaid[]>();
  let ikzePlan: ReturnType<typeof planIkze> | undefined;

  const grown = (value: number, percent: number, years: number) => value * (1 + percent / 100) ** years;
  const gainsTax = (gain: number) => Math.max(0, gain) * gainsRate;
  const newSavings = (use: Assumptions) => new Savings(use.savings, gainsRate);

  /** A fund on an ordinary account, taxed when it is sold. */
  function fund(value: number, years: number, use: Assumptions): { growth: number; costs: number } {
    const growth = grown(value, use.fund, years) - value;
    return { growth, costs: gainsTax(growth) };
  }

  /**
   * The chosen loan first. Whatever is left over then overpays the other loans, starting with the most
   * expensive one, as long as that beats a savings account.
   */
  function loan(option: Option, years: number, use: Assumptions): Raw {
    const next = options
      .flatMap((item) => (item.loan && item.key !== option.key ? [item.loan] : []))
      .filter((item) => rateOn(item, today) > use.savings * (1 - gainsRate))
      .sort((a, b) => rateOn(b, today) - rateOn(a, today));
    const plan = [option.loan!, ...next];
    const id = plan.map((item) => item.id).join('\n');
    let steps = overpaid.get(id);
    if (!steps) {
      let money: Flow = [amount];
      steps = plan.map((item) => {
        const step = overpay(item, money, today);
        money = step.free;
        return step;
      });
      overpaid.set(id, steps);
    }
    const free = steps.at(-1)!.free;
    const savings = newSavings(use);
    savings.balance = free[0]!;
    let saved = 0;
    for (let month = 1; month <= years * 12; month++) {
      savings.month(free[month]);
      for (const step of steps) saved += step.saved[month] ?? 0;
    }
    return { growth: saved + savings.interest, costs: savings.tax, rest: steps[0]!.free[0]!, nextLoans: next.map((item) => item.name) };
  }

  function ike(option: Option, years: number, use: Assumptions): Raw {
    const inside = Math.min(amount, option.limit!);
    const rest = amount - inside;
    const outside = fund(rest, years, use);
    const growth = grown(inside, use.fund, years) - inside;
    const early = amount + growth + outside.growth - outside.costs - gainsTax(growth);
    return { growth: growth + outside.growth, costs: outside.costs, rest, early };
  }

  /** The deposit goes first to the person who gets the most back from every zloty. */
  function planIkze() {
    const settings = data.taxSettings[0];
    const wantsJoint = settings?.joint ?? false;
    const tax = (contributions: Contribution[]) =>
      calculateTax({ people: data.person, incomes: data.income, contributions, reliefs: data, rules, joint: wantsJoint, deductIkze: true });
    const base = tax(data.contribution);
    const joint = wantsJoint && !base.jointExcluded;
    const baseOf = (personId: string | null) => base.people.find((person) => person.personId === personId)?.taxBase ?? 0;
    const deposit = (personId: string, value: number): Contribution => ({ id: `simulated-${personId}`, personId, account: 'IKZE', date: today, amount: value });
    const gain = (personId: string | null, limit: number) =>
      personId === null || limit === 0 ? 0 : (tax([...data.contribution, deposit(personId, limit)]).net - base.net) / limit;
    let left = amount;
    const parts = limits(data, 'IKZE', rules)
      .map((item) => ({ ...item, gain: gain(item.personId, item.left) }))
      .sort((a, b) => b.gain - a.gain || baseOf(b.personId) - baseOf(a.personId))
      .map(({ personId, left: limit }) => {
        const part = Math.min(left, limit);
        left -= part;
        return { personId, amount: part };
      });
    const deposits = parts
      .filter((part) => part.personId !== null && part.amount > 0)
      .map((part) => deposit(part.personId!, part.amount));
    const refund = tax([...data.contribution, ...deposits]).net - base.net;
    /** Closing IKZE early adds the whole payout to that person's income. */
    const earlyTax = (growth: number) => {
      if (data.person.length === 0) return householdScaleTax([parts[0]!.amount * growth], rules, false);
      const bases = base.people.map((person) => person.taxBase);
      const payouts = base.people.map((person) => (parts.find((part) => part.personId === person.personId)?.amount ?? 0) * growth);
      const taxed = bases.map((value, index) => value + payouts[index]!);
      return householdScaleTax(taxed, rules, joint) - householdScaleTax(bases, rules, joint);
    };
    return { refund, earlyTax, rest: left };
  }

  function ikze(years: number, use: Assumptions): Raw {
    ikzePlan ??= planIkze();
    const { rest, earlyTax } = ikzePlan;
    const inside = amount - rest;
    const outside = fund(rest, years, use);
    const payout = grown(inside, use.fund, years);
    const savings = newSavings(use);
    // The refund comes with the yearly tax return, so it is there after a year.
    const refund = years > 0 ? ikzePlan.refund : 0;
    savings.balance = refund;
    for (let month = 12; month < years * 12; month++) savings.month();
    const growth = payout - inside + outside.growth + savings.interest;
    const costs = outside.costs + savings.tax;
    return {
      growth,
      refund,
      costs: costs + (payout * rules.ikzePayoutRate) / 100,
      rest,
      early: amount + growth + refund - costs - earlyTax(payout / Math.max(1, inside)),
    };
  }

  /** The exemption that current OKI assets leave free, for all people together. */
  function okiFree(use: Assumptions): number {
    if (!use.okiExempt) return 0;
    if (data.person.length === 0) return oki.exemption;
    return data.person.reduce((sum, person) => {
      const now = { investment: 0, savings: 0, other: 0 };
      for (const asset of data.asset) {
        if (asset.account !== 'OKI' || asset.personId !== person.id) continue;
        now[asset.okiKind] += assetValueOn(asset, eventsOf(data, asset.id), data.quote, today);
      }
      return sum + oki.exemption - okiTax(now, oki).exempt;
    }, 0);
  }

  function okiAccount(years: number, use: Assumptions): Raw {
    const free = okiFree(use);
    let value = amount;
    let costs = 0;
    for (let year = 0; year < years; year++) {
      const end = grown(value, use.fund, 1);
      const tax = (Math.max(0, (value + end) / 2 - free) * oki.rate) / 100;
      costs += tax;
      value = end - tax;
    }
    return { growth: value - amount + costs, costs };
  }

  function bonds(years: number, use: Assumptions): Raw {
    let value = amount;
    let growth = 0;
    let costs = 0;
    for (let left = years; left > 0; left -= BOND_YEARS) {
      const interest = grown(value, use.bonds, Math.min(left, BOND_YEARS)) - value;
      const fee = left < BOND_YEARS ? Math.min(value * BOND_FEE, interest) : 0;
      const taken = gainsTax(interest) + fee;
      // With very low interest the tax could otherwise eat into the capital.
      const cost = Math.min(taken, interest);
      growth += interest;
      costs += cost;
      value += interest - cost;
    }
    return { growth, costs };
  }

  function gold(years: number, use: Assumptions): Raw {
    const market = grown(amount, use.gold, years);
    return { growth: market - amount, costs: (market * use.goldCost) / 100 };
  }

  function savingsAccount(years: number, use: Assumptions): Raw {
    const savings = newSavings(use);
    savings.balance = amount;
    for (let month = 0; month < years * 12; month++) savings.month();
    return { growth: savings.interest, costs: savings.tax };
  }

  const run: Simulation['run'] = (key, years, changes) => {
    const option = options.find((item) => item.key === key);
    if (!option) throw new Error(`Unknown option ${key}`);
    const use = { ...assumptions, ...changes };
    const raw = {
      loan: () => loan(option, years, use),
      ike: () => ike(option, years, use),
      ikze: () => ikze(years, use),
      oki: () => okiAccount(years, use),
      fund: () => fund(amount, years, use),
      bonds: () => bonds(years, use),
      gold: () => gold(years, use),
      savings: () => savingsAccount(years, use),
    }[option.kind]() as Raw;
    const refund = raw.refund ?? 0;
    return {
      key,
      value: round(amount + raw.growth + refund - raw.costs),
      growth: round(raw.growth),
      refund: round(refund),
      costs: round(raw.costs),
      rest: round(raw.rest ?? 0),
      early: raw.early === undefined ? null : round(raw.early),
      nextLoans: raw.nextLoans ?? [],
    };
  };

  return { amount, assumptions, options, taxYear, okiYear, run };
}

/** What an amount received after some years is worth in today's money. */
export function inTodaysMoney(value: number, inflation: number, years: number): number {
  return round(value / (1 + inflation / 100) ** years);
}

const LOWEST = -20;
const HIGHEST = 40;

/**
 * Yearly growth at which a fund or gold matches `target`.
 * Null when even an unrealistic rate is not enough, or when any rate is.
 */
export function breakEven(simulation: Simulation, key: string, years: number, target: number): number | null {
  const field = key === 'gold' ? 'gold' : 'fund';
  const value = (percent: number) => simulation.run(key, years, { [field]: percent }).value;
  let low = LOWEST;
  let high = HIGHEST;
  if (value(low) >= target || value(high) < target) return null;
  while (high - low > 0.0005) {
    const middle = (low + high) / 2;
    if (value(middle) >= target) high = middle;
    else low = middle;
  }
  return high;
}
