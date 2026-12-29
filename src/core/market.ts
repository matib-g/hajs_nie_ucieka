import { addDays, monthOf, shiftMonths, type IsoDate } from './dates';
import { listingSchema, marketQuoteSchema, TYPES_OF, type Asset, type Listing, type MarketQuote } from './model';

/** The Polish central bank quotes only gold, so other metals come from the same sources as funds. */
const METAL_LISTINGS: Record<(typeof TYPES_OF.metal)[number], Listing> = {
  silver: { symbol: 'XAGUSD.FOREX', currency: 'USD' },
  platinum: { symbol: 'XPTUSD.FOREX', currency: 'USD' },
  palladium: { symbol: 'XPDUSD.FOREX', currency: 'USD' },
};
/** Metals are quoted per troy ounce, and the app counts grams. */
const GRAMS_IN_OUNCE = 31.1034768;

/** Where the price of an asset comes from, and how many of its units one quote covers. */
export function listingOf(asset: Pick<Asset, 'class' | 'type' | 'listing'>): { listing: Listing; units: number } | null {
  if (asset.class === 'fund' && asset.listing) return { listing: asset.listing, units: 1 };
  const metal = asset.class === 'metal' && TYPES_OF.metal.find((type) => type === asset.type);
  return metal ? { listing: METAL_LISTINGS[metal], units: GRAMS_IN_OUNCE } : null;
}

/** none: prices are typed in. Every computer has its own choice. */
export const MARKET_SOURCES = ['none', 'yahoo', 'eodhd'] as const;
export type MarketSource = (typeof MARKET_SOURCES)[number];

/** The longest chart shows two years. */
const HISTORY_MONTHS = 24;

export interface FoundListing extends Listing {
  name: string;
  /** A recent price in the listing's currency, when the source knows it. */
  price: number | null;
  date: IsoDate | null;
}

/** Null for a currency that the app cannot convert to PLN. Sources spell the penny differently. */
export function toListing(symbol: string, currency: unknown): Listing | null {
  return listingSchema.safeParse({ symbol, currency: currency === 'GBp' ? 'GBX' : currency }).data ?? null;
}

/** London quotes many funds in pence, which are turned into pounds here. Null when there is no usable price. */
export function toQuote({ symbol, currency }: Listing, date: IsoDate, price: number): MarketQuote | null {
  const pence = currency === 'GBX';
  const quote = { symbol, date, price: pence ? Number((price / 100).toPrecision(10)) : price, currency: pence ? 'GBP' : currency };
  return marketQuoteSchema.safeParse(quote).data ?? null;
}

/** The last weekday before today. Its closing price is known by now, today's may not be. */
export function lastSession(today: IsoDate): IsoDate {
  let day = addDays(today, -1);
  while ([0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) day = addDays(day, -1);
  return day;
}

/**
 * Listings without a fresh price, the most outdated first. The free EODHD plan allows
 * 20 questions a day, so whatever does not fit goes first the next day.
 */
export function outdatedListings(
  assets: Pick<Asset, 'class' | 'type' | 'listing'>[],
  known: MarketQuote[],
  today: IsoDate,
): { listing: Listing; from: IsoDate }[] {
  const newest = new Map<string, IsoDate>();
  for (const { symbol, date } of known) if (date > (newest.get(symbol) ?? '')) newest.set(symbol, date);
  const listings = new Map<string, Listing>();
  for (const asset of assets) {
    const listing = listingOf(asset)?.listing;
    if (listing) listings.set(listing.symbol, listing);
  }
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
