import { shiftMonths, type IsoDate } from './dates';
import type { Lease, Liability, Loan } from './model';
import { round } from './money';

export type Effect = 'shorter' | 'lower';

export interface Instalment {
  number: number;
  date: IsoDate;
  payment: number;
  capital: number;
  interest: number;
  /** Paid on top of the instalment on or after its date, before the next one. */
  overpayment: number;
  balance: number;
}

/** Overpayments being tried out in the calculator. They are never saved. */
export interface Plan {
  monthly: number;
  once: number;
  /** The one-off overpayment lands with this instalment, counted from `from`. */
  onceAfter: number;
  /** Instalments dated on or before this day are history and stay untouched. */
  from: IsoDate;
  effect: Effect;
}

export interface LoanSummary {
  instalments: Instalment[];
  interest: number;
  overpaid: number;
  end: IsoDate;
}

/** Equal instalment that repays `balance` in `count` months. */
export function annuity(balance: number, annualPercent: number, count: number): number {
  const monthly = annualPercent / 100 / 12;
  if (monthly === 0) return Math.ceil(balance / count);
  return round((balance * monthly) / (1 - (1 + monthly) ** -count));
}

export function rateOn(loan: Loan, date: IsoDate): number {
  const rates = [...loan.loan.rates].sort((a, b) => a.from.localeCompare(b.from));
  return (rates.findLast((rate) => rate.from <= date) ?? rates[0])!.percent;
}

/** How many equal payments of this size are still needed. */
function paymentsLeft(balance: number, annualPercent: number, payment: number, limit: number): number {
  let left = balance;
  for (let count = 1; count < limit; count++) {
    left += round((left * annualPercent) / 1200) - payment;
    if (left <= 0) return count;
  }
  return limit;
}

export function simulateLoan(loan: Loan, plan?: Plan): LoanSummary {
  const { principal, months, payments, overpayments } = loan.loan;
  const instalments: Instalment[] = [];
  const recorded = [...overpayments].sort((a, b) => a.date.localeCompare(b.date));
  let balance = principal;
  let interestTotal = 0;
  let overpaid = 0;
  let planned = 0;
  let rate = rateOn(loan, loan.firstPayment);
  let payment = annuity(balance, rate, months);
  let capitalPart = round(balance / months);
  /** The instalment that closes the loan if nothing else changes. */
  let last = months;
  /** Earlier overpayments may have shortened the loan, so count what is really left. */
  const updateLast = (paid: number) => {
    const limit = last - paid;
    last = paid + (payments === 'equal' ? paymentsLeft(balance, rate, payment, limit) : Math.min(limit, Math.ceil(balance / capitalPart)));
  };

  for (let number = 1; number <= months && balance > 0; number++) {
    const date = shiftMonths(loan.firstPayment, number - 1);
    const next = shiftMonths(loan.firstPayment, number);
    const currentRate = rateOn(loan, date);
    if (currentRate !== rate) {
      if (payments === 'equal') {
        updateLast(number - 1);
        payment = annuity(balance, currentRate, last - number + 1);
      }
      rate = currentRate;
    }

    const interest = round((balance * rate) / 1200);
    let capital = payments === 'equal' ? payment - interest : capitalPart;
    if (capital >= balance || number === last) capital = balance;
    balance -= capital;
    interestTotal += interest;

    const extra: { amount: number; effect: Effect }[] = recorded.filter(
      (item) => (item.date >= date || number === 1) && (item.date < next || number === months),
    );
    if (plan && date > plan.from) {
      planned++;
      const amount = plan.monthly + (planned === plan.onceAfter ? plan.once : 0);
      if (amount > 0) extra.push({ amount, effect: plan.effect });
    }
    let overpayment = 0;
    for (const item of extra) {
      if (item.effect === 'lower' && balance > 0) updateLast(number);
      const amount = Math.min(balance, item.amount);
      balance -= amount;
      overpayment += amount;
      if (item.effect === 'lower' && balance > 0 && number < last) {
        payment = annuity(balance, rate, last - number);
        capitalPart = round(balance / (last - number));
      }
    }
    overpaid += overpayment;
    instalments.push({ number, date, payment: capital + interest, capital, interest, overpayment, balance });
  }

  return { instalments, interest: interestTotal, overpaid, end: instalments.at(-1)!.date };
}

export function leaseInstalments(lease: Lease): Instalment[] {
  const { instalment, months, buyout } = lease.lease;
  const total = instalment * months + buyout;
  return Array.from({ length: months }, (_, index) => {
    const number = index + 1;
    const closing = number === months ? buyout : 0;
    const payment = instalment + closing;
    return {
      number,
      date: shiftMonths(lease.firstPayment, index),
      payment,
      capital: payment,
      interest: 0,
      overpayment: 0,
      balance: total - instalment * number - closing,
    };
  });
}

export function leaseTotalCost(lease: Lease): number {
  const { initialFee, instalment, months, buyout } = lease.lease;
  return initialFee + instalment * months + buyout;
}

export function instalmentsOf(liability: Liability): Instalment[] {
  return liability.kind === 'lease' ? leaseInstalments(liability) : simulateLoan(liability).instalments;
}

/** What is owed at the end of the given day. */
export function balanceOn(liability: Liability, date: IsoDate, schedule = instalmentsOf(liability)): number {
  const paid = schedule.findLast((row) => row.date <= date);
  if (!paid) {
    // Before the first listed instalment the balance is the starting one.
    const opening = shiftMonths(liability.firstPayment, -1);
    if (date < opening) return 0;
    if (liability.kind !== 'lease') return liability.loan.principal;
    return liability.lease.instalment * liability.lease.months + liability.lease.buyout;
  }
  if (liability.kind === 'lease' || paid.overpayment === 0) return paid.balance;
  // An overpayment counts from its own date, not from the instalment before it.
  const later = liability.loan.overpayments
    .filter((item) => item.date > date && item.date >= paid.date && item.date < shiftMonths(paid.date, 1))
    .reduce((sum, item) => sum + item.amount, 0);
  return paid.balance + Math.min(later, paid.overpayment);
}
