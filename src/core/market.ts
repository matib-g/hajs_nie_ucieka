import { z } from 'zod';
import { addDays, isIsoDate, monthOf, shiftMonths, type IsoDate } from './dates';
import { listingSchema, type Asset, type Listing, type MarketQuote } from './model';

/** Prices of funds and shares, https://eodhd.com. Needs a free key of the person who uses it. */
export const EODHD_ORIGIN = 'https://eodhd.com';
/** The longest chart shows two years. The free plan answers with the last one. */
const HISTORY_MONTHS = 24;

/** Only the symbol, a starting day and the key leave the computer. Amounts and holdings never do. */
export function pricesUrl(symbol: string, from: IsoDate, key: string): string {
  const query = new URLSearchParams({ from, period: 'd', fmt: 'json', api_token: key });
  return `${EODHD_ORIGIN}/api/eod/${encodeURIComponent(symbol)}?${query}`;
}

export function searchUrl(text: string, key: string): string {
  const query = new URLSearchParams({ limit: '15', fmt: 'json', api_token: key });
  return `${EODHD_ORIGIN}/api/search/${encodeURIComponent(text)}?${query}`;
}

const dayPrice = z.object({ date: z.string().refine(isIsoDate), close: z.number().positive() });

/**
 * Uses the price from the day itself, not the one adjusted for later dividends.
 * London quotes many funds in pence, which are turned into pounds here.
 */
export function parsePrices(listing: Listing, body: unknown): MarketQuote[] {
  const pence = listing.currency === 'GBX';
  // Days without trade have no price, and the free plan adds a row with a warning.
  return z.array(z.unknown()).parse(body).flatMap((row) => {
    const day = dayPrice.safeParse(row);
    if (!day.success) return [];
    const { date, close } = day.data;
    const { symbol } = listing;
    return [{ symbol, date, price: pence ? close / 100 : close, currency: pence ? 'GBP' : (listing.currency as MarketQuote['currency']) }];
  });
}

export interface FoundListing extends Listing {
  name: string;
  /** Last closing price in the listing's currency, when the provider knows it. */
  price: number | null;
  date: IsoDate | null;
}

const foundRow = z.object({
  Code: z.string(),
  Exchange: z.string(),
  Name: z.string(),
  Currency: z.string().nullish(),
  previousClose: z.number().positive().nullish().catch(null),
  previousCloseDate: z.string().refine(isIsoDate).nullish().catch(null),
});

/** Leaves out listings in currencies that the app cannot convert to PLN. */
export function parseSearch(body: unknown): FoundListing[] {
  return z.array(z.unknown()).parse(body).flatMap((item) => {
    const row = foundRow.safeParse(item);
    if (!row.success) return [];
    const { Code, Exchange, Name, Currency, previousClose, previousCloseDate } = row.data;
    const listing = listingSchema.safeParse({
      symbol: `${Code}.${Exchange}`,
      currency: Currency === 'GBp' ? 'GBX' : Currency,
    });
    if (!listing.success) return [];
    return [{ ...listing.data, name: Name, price: previousClose ?? null, date: previousCloseDate ?? null }];
  });
}

/** The last weekday before today. Its closing price is known by now, today's may not be. */
export function lastSession(today: IsoDate): IsoDate {
  let day = addDays(today, -1);
  while ([0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) day = addDays(day, -1);
  return day;
}

/**
 * Listings without a fresh price, the most outdated first. The free plan allows
 * 20 questions a day, so whatever does not fit goes first the next day.
 */
export function outdatedListings(
  assets: Pick<Asset, 'class' | 'listing'>[],
  known: MarketQuote[],
  today: IsoDate,
): { listing: Listing; from: IsoDate }[] {
  const newest = new Map<string, IsoDate>();
  for (const { symbol, date } of known) if (date > (newest.get(symbol) ?? '')) newest.set(symbol, date);
  const listings = new Map<string, Listing>();
  for (const { class: kind, listing } of assets) if (kind === 'fund' && listing) listings.set(listing.symbol, listing);
  return [...listings.values()]
    .map((listing) => ({ listing, last: newest.get(listing.symbol) ?? '' }))
    .filter(({ last }) => last < lastSession(today))
    .sort((a, b) => a.last.localeCompare(b.last))
    .map(({ listing, last }) => ({ listing, from: last || shiftMonths(today, -HISTORY_MONTHS) }));
}

/** One price per month is enough for the charts. Fetched prices replace known ones. */
export function mergePrices(known: MarketQuote[], fetched: MarketQuote[]): MarketQuote[] {
  const lastInMonth = new Map<string, MarketQuote>();
  for (const quote of [...known, ...fetched]) {
    const key = `${quote.symbol} ${monthOf(quote.date)}`;
    const other = lastInMonth.get(key);
    if (!other || quote.date >= other.date) lastInMonth.set(key, quote);
  }
  return [...lastInMonth.values()].sort((a, b) => a.symbol.localeCompare(b.symbol) || a.date.localeCompare(b.date));
}
