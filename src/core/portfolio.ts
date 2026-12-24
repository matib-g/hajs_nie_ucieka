import { addMonths, endOfMonth, monthOf, type IsoDate } from './dates';
import { bondValue, BOND_FACE_VALUE } from './bonds';
import { balanceOn, instalmentsOf } from './loans';
import { ASSET_CLASSES, type Asset, type AssetEvent, type Household, type Prices, type Quote } from './model';
import { round } from './money';

const byDate = <T extends { date: IsoDate }>(items: T[]) => [...items].sort((a, b) => a.date.localeCompare(b.date));

export const eventsOf = (data: Household, assetId: string) =>
  byDate(data.assetEvent.filter((event) => event.assetId === assetId));

export function unitsOn(events: AssetEvent[], date: IsoDate): number {
  let units = 0;
  for (const event of events) {
    if (event.date > date) continue;
    if (event.kind === 'buy') units += event.units;
    if (event.kind === 'sell') units -= event.units;
  }
  // Fractional units leave tiny binary residue after a full sale.
  return Math.max(0, Math.round(units * 1e8) / 1e8);
}

export interface Price {
  /** PLN grosze for one unit, not rounded. */
  value: number;
  date: IsoDate;
  /** quote: gold from NBP; market: a closing price from an exchange. */
  source: 'manual' | 'quote' | 'market' | 'purchase';
}

function lastQuote<T extends { symbol: string; date: IsoDate }>(quotes: T[], symbol: T['symbol'], date: IsoDate): T | null {
  let found: T | null = null;
  for (const quote of quotes) {
    if (quote.symbol === symbol && quote.date <= date && (!found || quote.date > found.date)) found = quote;
  }
  return found;
}

/** PLN for one unit of a currency. */
const rateOn = (quotes: Quote[], currency: Asset['currency'], date: IsoDate): number | null =>
  currency === 'PLN' ? 1 : (lastQuote(quotes, currency, date)?.value ?? null);

/**
 * The newest known price wins. On the same day a manual price beats a quote,
 * and a quote beats the price implied by a purchase.
 */
export function priceOn(asset: Asset, events: AssetEvent[], prices: Prices, date: IsoDate): Price | null {
  const candidates: Price[] = [];
  const implied = events.findLast((event) => event.kind === 'buy' && event.units > 0 && event.date <= date);
  if (implied) candidates.push({ value: implied.amount / implied.units, date: implied.date, source: 'purchase' });

  if (asset.class === 'gold') {
    const quote = lastQuote(prices.quote, 'XAU', date);
    if (quote) candidates.push({ value: quote.value * 100, date: quote.date, source: 'quote' });
  }

  if (asset.class === 'fund' && asset.listing) {
    const quote = lastQuote(prices.marketQuote, asset.listing.symbol, date);
    const rate = quote && rateOn(prices.quote, quote.currency, date);
    if (rate) candidates.push({ value: quote.price * 100 * rate, date: quote.date, source: 'market' });
  }

  const manual = events.findLast((event) => event.kind === 'price' && event.date <= date);
  if (manual) {
    const rate = rateOn(prices.quote, asset.currency, date);
    if (rate) candidates.push({ value: manual.amount * rate, date: manual.date, source: 'manual' });
  }
  return candidates.reduce<Price | null>((best, item) => (!best || item.date >= best.date ? item : best), null);
}

export function assetValueOn(asset: Asset, events: AssetEvent[], prices: Prices, date: IsoDate): number {
  if (asset.class === 'fund' || asset.class === 'gold') {
    const units = unitsOn(events, date);
    if (units === 0) return 0;
    return round(units * (priceOn(asset, events, prices, date)?.value ?? 0));
  }

  if (asset.class === 'bond') {
    // Sold bonds are taken from the oldest purchase first.
    let sold = events.filter((e) => e.kind === 'sell' && e.date <= date).reduce((sum, e) => sum + e.units, 0);
    let value = 0;
    for (const event of events) {
      if (event.kind !== 'buy' || event.date > date) continue;
      const kept = Math.max(0, event.units - sold);
      sold = Math.max(0, sold - event.units);
      value += bondValue(kept * BOND_FACE_VALUE, event.date, asset.bondRates, date);
    }
    return value;
  }

  let value = 0;
  const valued = events.findLast((event) => event.kind === 'value' && event.date <= date);
  if (valued) value = valued.amount;
  for (const event of events) {
    // A valuation describes the end of its day, so same-day transactions are already in it.
    if (event.date > date || (valued && event.date <= valued.date)) continue;
    if (event.kind === 'buy') value += event.amount;
    if (event.kind === 'sell') value = asset.class === 'account' ? value - event.amount : 0;
  }
  return Math.max(0, value);
}

export interface AssetResult {
  value: number;
  /** Money put in minus money taken out. Null when no purchase was recorded. */
  cost: number | null;
  gain: number | null;
}

export function assetResult(asset: Asset, events: AssetEvent[], prices: Prices, date: IsoDate): AssetResult {
  const value = assetValueOn(asset, events, prices, date);
  const sum = (kind: AssetEvent['kind']) =>
    events.filter((event) => event.kind === kind && event.date <= date).reduce((total, e) => total + e.amount, 0);
  const bought = sum('buy');
  if (bought === 0) return { value, cost: null, gain: null };
  const cost = bought - sum('sell');
  return { value, cost, gain: value - cost };
}

export interface Snapshot {
  date: IsoDate;
  assets: number;
  debts: number;
  net: number;
}

/** Month-end points going back `months` months, with today as the last point. */
export function timeline(today: IsoDate, months: number): IsoDate[] {
  return Array.from({ length: months + 1 }, (_, index) =>
    index === months ? today : endOfMonth(addMonths(monthOf(today), index - months)),
  );
}

export function assetHistory(data: Household, asset: Asset, dates: IsoDate[]): number[] {
  const events = eventsOf(data, asset.id);
  return dates.map((date) => assetValueOn(asset, events, data, date));
}

export function debtHistory(liability: Household['liability'][number], dates: IsoDate[]): number[] {
  const schedule = instalmentsOf(liability);
  return dates.map((date) => balanceOn(liability, date, schedule));
}

export function netWorthHistory(data: Household, dates: IsoDate[]): Snapshot[] {
  const add = (rows: number[][]) => dates.map((_, index) => rows.reduce((sum, row) => sum + row[index]!, 0));
  const assets = add(data.asset.map((asset) => assetHistory(data, asset, dates)));
  const debts = add(data.liability.map((liability) => debtHistory(liability, dates)));
  return dates.map((date, index) => ({
    date,
    assets: assets[index]!,
    debts: debts[index]!,
    net: assets[index]! - debts[index]!,
  }));
}

export interface Share {
  class: Asset['class'];
  value: number;
  percent: number;
}

/** Shares of the total assets. Debts do not reduce them. */
export function allocation(items: { class: Asset['class']; value: number }[]): Share[] {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return ASSET_CLASSES.map((name) => {
    const value = items.filter((item) => item.class === name).reduce((sum, item) => sum + item.value, 0);
    return { class: name, value, percent: total === 0 ? 0 : (value / total) * 100 };
  }).filter((share) => share.value > 0);
}

/** Average month-end value of one person's OKI assets, from January to today or to the end of the year. */
export function okiAverage(data: Household, personId: string, year: number, today: IsoDate) {
  const average = { investment: 0, savings: 0, other: 0 };
  const dates: IsoDate[] = [];
  for (let month = 1; month <= 12; month++) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    if (key < monthOf(today)) dates.push(endOfMonth(key));
    else if (key === monthOf(today)) dates.push(today);
  }
  if (dates.length === 0) return average;
  for (const asset of data.asset) {
    if (asset.account !== 'OKI' || asset.personId !== personId) continue;
    const values = assetHistory(data, asset, dates);
    average[asset.okiKind] += round(values.reduce((sum, value) => sum + value, 0) / dates.length);
  }
  return average;
}
