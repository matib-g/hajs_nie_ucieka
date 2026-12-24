import type { Asset, AssetEvent, Expense, Goal, GoalEntry, Income, Lease, Loan, LoanTerms, MarketQuote, Quote } from '../src/core/model';

export const pln = (value: number) => Math.round(value * 100);

export const loan = (terms: Partial<LoanTerms> = {}, firstPayment = '2027-01-05'): Loan => ({
  id: 'loan',
  name: 'Kredyt',
  kind: 'mortgage',
  firstPayment,
  loan: {
    principal: pln(400_000),
    months: 300,
    payments: 'equal',
    rates: [{ from: '2027-01-01', percent: 7 }],
    overpayments: [],
    ...terms,
  },
});

export const lease = (): Lease => ({
  id: 'lease',
  name: 'Leasing',
  kind: 'lease',
  firstPayment: '2026-01-05',
  lease: { assetValue: pln(100_000), initialFee: pln(20_000), instalment: pln(2_800), months: 35, buyout: pln(1_000) },
});

export const asset = (patch: Partial<Asset> = {}): Asset => ({
  id: 'a',
  name: 'Aktywo',
  class: 'fund',
  account: 'regular',
  personId: null,
  currency: 'PLN',
  okiKind: 'investment',
  bondRates: [],
  listing: null,
  ...patch,
});

/** Quotes for tests of prices. */
export const prices = (quote: Quote[] = [], marketQuote: MarketQuote[] = []) => ({ quote, marketQuote });

let counter = 0;
export const event = (
  kind: AssetEvent['kind'],
  date: string,
  amount: number,
  units = 0,
  assetId = 'a',
): AssetEvent => ({ id: `e${counter++}`, assetId, kind, date, amount: pln(amount), units });

export const expense = (patch: Partial<Expense>): Expense => ({
  id: `x${counter++}`,
  name: 'Wydatek',
  category: 'home',
  amount: pln(100),
  date: '2026-07-10',
  day: null,
  every: 0,
  until: null,
  ...patch,
});

export const income = (patch: Partial<Income>): Income => ({
  id: `i${counter++}`,
  name: 'Dochód',
  kind: 'employment',
  personId: 'anna',
  monthly: 0,
  from: '2025-01-01',
  to: null,
  ...patch,
});

export const goal = (patch: Partial<Goal> = {}): Goal => ({
  id: 'g',
  name: 'Cel',
  target: pln(12_000),
  due: null,
  assetIds: [],
  closed: null,
  ...patch,
});

export const goalEntry = (date: string, amount: number, kind: GoalEntry['kind'] = 'deposit', goalId = 'g'): GoalEntry => ({
  id: `g${counter++}`,
  goalId,
  date,
  kind,
  amount: pln(amount),
});
