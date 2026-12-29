import { z } from 'zod';
import type { IsoDate } from './dates';
import { toListing, toQuote, type FoundListing } from './market';
import type { MarketQuote } from './model';

/**
 * Yahoo Finance has no official access for programs, so the format can change without
 * notice. Its terms forbid automated access without permission; the app says so
 * before anyone chooses this source.
 */
const ORIGIN = 'https://query1.finance.yahoo.com';

/** Exchange codes in saved symbols follow EODHD, so that a family can change the source at any time. */
const SUFFIXES: Record<string, string> = {
  WAR: 'WA', XETRA: 'DE', LSE: 'L', AS: 'AS', PA: 'PA', MI: 'MI', SW: 'SW', BR: 'BR', LS: 'LS', MC: 'MC', VI: 'VI', IR: 'IR',
  HE: 'HE', AT: 'AT', F: 'F', STU: 'SG', MU: 'MU', DU: 'DU', HM: 'HM', HA: 'HA',
};
const EXCHANGES = new Map(Object.entries(SUFFIXES).map(([exchange, suffix]) => [suffix, exchange]));

/** VWCE.XETRA is VWCE.DE at Yahoo. Null when the exchange is not on the list. */
export function toYahoo(symbol: string): string | null {
  if (METALS[symbol]) return METALS[symbol];
  const [code, exchange] = symbol.split('.') as [string, string];
  if (exchange === 'US') return code;
  return SUFFIXES[exchange] ? `${code}.${SUFFIXES[exchange]}` : null;
}

export function fromYahoo(symbol: string): string | null {
  const [code, suffix, ...rest] = symbol.split('.');
  if (rest.length > 0) return null;
  const exchange = suffix === undefined ? 'US' : EXCHANGES.get(suffix);
  return exchange ? `${code}.${exchange}` : null;
}

/** Yahoo has no spot prices of metals, only the nearest futures contracts, which stay close to them. */
const METALS: Record<string, string> = { 'XAGUSD.FOREX': 'SI=F', 'XPTUSD.FOREX': 'PL=F', 'XPDUSD.FOREX': 'PA=F' };

const midnight = (date: IsoDate) => String(Date.parse(`${date}T00:00:00Z`) / 1000);

/** Asks about whole days before today, because today's price still changes. */
export function yahooPricesUrl(yahooSymbol: string, from: IsoDate, today: IsoDate): string {
  const query = new URLSearchParams({ period1: midnight(from), period2: midnight(today), interval: '1d' });
  return `${ORIGIN}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?${query}`;
}

/** Tells the currency and a recent price. */
export function yahooListingUrl(yahooSymbol: string): string {
  return `${ORIGIN}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=5d&interval=1d`;
}

export function yahooSearchUrl(text: string): string {
  return `${ORIGIN}/v1/finance/search?${new URLSearchParams({ q: text, quotesCount: '10', newsCount: '0' })}`;
}

const chart = z.object({
  chart: z.object({
    result: z.tuple([
      z.object({
        meta: z.object({
          currency: z.string(),
          gmtoffset: z.number(),
          regularMarketPrice: z.number().positive().optional(),
          regularMarketTime: z.number().optional(),
        }),
        // Both are missing when there was no session in the period.
        timestamp: z.array(z.number()).default([]),
        indicators: z.object({ quote: z.tuple([z.object({ close: z.array(z.number().nullable()).default([]) })]) }),
      }),
    ]),
  }),
});

/** The day at the exchange, not in the time zone of this computer. */
const dayAt = (seconds: number, offset: number): IsoDate => new Date((seconds + offset) * 1000).toISOString().slice(0, 10);
/** Prices arrive as rounded binary fractions, such as 124.62000274658203. */
const tidy = (price: number) => Number(price.toPrecision(7));

export function parseYahooPrices(symbol: string, body: unknown): MarketQuote[] {
  const { meta, timestamp, indicators } = chart.parse(body).chart.result[0];
  const listing = toListing(symbol, meta.currency);
  if (!listing) return [];
  const { close } = indicators.quote[0];
  return timestamp.flatMap((time, index) => toQuote(listing, dayAt(time, meta.gmtoffset), tidy(close[index] ?? 0)) ?? []);
}

const search = z.object({ quotes: z.array(z.unknown()) });
const foundRow = z.object({
  symbol: z.string(),
  quoteType: z.enum(['EQUITY', 'ETF', 'MUTUALFUND']),
  longname: z.string().optional(),
  shortname: z.string().optional(),
});

/** Search results have no currency. It comes from a separate question about each of them. */
export function parseYahooSearch(body: unknown): { symbol: string; yahooSymbol: string; name: string }[] {
  return search.parse(body).quotes.flatMap((item) => {
    const row = foundRow.safeParse(item).data;
    const symbol = row && fromYahoo(row.symbol);
    return symbol ? [{ symbol, yahooSymbol: row.symbol, name: row.longname ?? row.shortname ?? row.symbol }] : [];
  });
}

export function parseYahooListing(symbol: string, name: string, body: unknown): FoundListing | null {
  const { currency, gmtoffset, regularMarketPrice, regularMarketTime } = chart.parse(body).chart.result[0].meta;
  const listing = toListing(symbol, currency);
  const date = regularMarketTime === undefined ? null : dayAt(regularMarketTime, gmtoffset);
  return listing && { ...listing, name, price: regularMarketPrice ?? null, date };
}
