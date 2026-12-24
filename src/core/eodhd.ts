import { z } from 'zod';
import { isIsoDate, type IsoDate } from './dates';
import { toListing, toQuote, type FoundListing } from './market';
import type { Listing, MarketQuote } from './model';

/** https://eodhd.com, needs a free key. The free plan covers the last year. */
const ORIGIN = 'https://eodhd.com';

/** Only the symbol, a starting day and the key leave the computer. Amounts and holdings never do. */
export function eodhdPricesUrl(symbol: string, from: IsoDate, key: string): string {
  const query = new URLSearchParams({ from, period: 'd', fmt: 'json', api_token: key });
  return `${ORIGIN}/api/eod/${encodeURIComponent(symbol)}?${query}`;
}

export function eodhdSearchUrl(text: string, key: string): string {
  const query = new URLSearchParams({ limit: '15', fmt: 'json', api_token: key });
  return `${ORIGIN}/api/search/${encodeURIComponent(text)}?${query}`;
}

const dayPrice = z.object({ date: z.string().refine(isIsoDate), close: z.number().positive() });

/** Uses the price from the day itself, not the one adjusted for later dividends. */
export function parseEodhdPrices(listing: Listing, body: unknown): MarketQuote[] {
  // Days without trade have no price, and a row may hold only a warning.
  return z.array(z.unknown()).parse(body).flatMap((row) => {
    const day = dayPrice.safeParse(row).data;
    return (day && toQuote(listing, day.date, day.close)) ?? [];
  });
}

const foundRow = z.object({
  Code: z.string(),
  Exchange: z.string(),
  Name: z.string(),
  Currency: z.string().nullish(),
  previousClose: z.number().positive().nullish().catch(null),
  previousCloseDate: z.string().refine(isIsoDate).nullish().catch(null),
});

export function parseEodhdSearch(body: unknown): FoundListing[] {
  return z.array(z.unknown()).parse(body).flatMap((item) => {
    const row = foundRow.safeParse(item).data;
    const listing = row && toListing(`${row.Code}.${row.Exchange}`, row.Currency);
    return listing ? [{ ...listing, name: row.Name, price: row.previousClose ?? null, date: row.previousCloseDate ?? null }] : [];
  });
}
