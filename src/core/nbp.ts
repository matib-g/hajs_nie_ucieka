import { z } from 'zod';
import { isIsoDate, monthOf } from './dates';
import type { Asset, Quote } from './model';

/** Public API of the Polish central bank, https://api.nbp.pl */
export const NBP_ORIGIN = 'https://api.nbp.pl';
/** The API returns at most 255 latest quotes. */
const LATEST = 255;

const date = z.string().refine(isIsoDate);
const gold = z.array(z.object({ data: date, cena: z.number().positive() }));
const currency = z.object({ rates: z.array(z.object({ effectiveDate: date, mid: z.number().positive() })) });

/** Only the symbol leaves the computer. Amounts and holdings never do. */
export function nbpUrl(symbol: Quote['symbol']): string {
  const path = symbol === 'XAU' ? 'cenyzlota' : `exchangerates/rates/a/${symbol.toLowerCase()}`;
  return `${NBP_ORIGIN}/api/${path}/last/${LATEST}?format=json`;
}

export function parseNbp(symbol: Quote['symbol'], body: unknown): Quote[] {
  const rows =
    symbol === 'XAU'
      ? gold.parse(body).map((row) => ({ date: row.data, value: row.cena }))
      : currency.parse(body).rates.map((row) => ({ date: row.effectiveDate, value: row.mid }));
  return rows.map((row) => ({ id: `${symbol}@${row.date}`, symbol, ...row }));
}

/** One quote per past month is enough for the charts, plus the newest one. */
export function quotesToSave(fetched: Quote[], known: Quote[]): Quote[] {
  const lastInMonth = new Map<string, Quote>();
  for (const quote of [...fetched].sort((a, b) => a.date.localeCompare(b.date))) {
    lastInMonth.set(`${quote.symbol} ${monthOf(quote.date)}`, quote);
  }
  const knownIds = new Set(known.map((quote) => quote.id));
  return [...lastInMonth.values()].filter((quote) => !knownIds.has(quote.id));
}

export function neededSymbols(assets: Pick<Asset, 'class' | 'currency' | 'listing'>[]): Quote['symbol'][] {
  const symbols = assets.flatMap((asset) => {
    if (asset.class === 'gold') return ['XAU' as const];
    // Other metals are quoted in dollars.
    if (asset.class === 'metal') return ['USD' as const];
    const listed = asset.class === 'fund' ? asset.listing?.currency : undefined;
    return [asset.currency, ...(listed ? [listed === 'GBX' ? ('GBP' as const) : listed] : [])];
  });
  return [...new Set(symbols)].filter((symbol) => symbol !== 'PLN');
}
