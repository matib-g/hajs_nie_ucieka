import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eodhdPricesUrl, eodhdSearchUrl, parseEodhdPrices, parseEodhdSearch } from '../src/core/eodhd';
import { lastSession, mergePrices, outdatedListings, type MarketSource } from '../src/core/market';
import { assetSchema, type Listing, type MarketQuote } from '../src/core/model';
import { assetValueOn, priceOn } from '../src/core/portfolio';
import { fromYahoo, parseYahooListing, parseYahooPrices, parseYahooSearch, toYahoo, yahooPricesUrl, yahooSearchUrl } from '../src/core/yahoo';
import { loadMarket, saveMarket } from '../src/storage/market';
import { Repository } from '../src/storage/repository';
import { asset, event, pln, prices } from './helpers';

const XETRA: Listing = { symbol: 'VWCE.XETRA', currency: 'EUR' };
const LONDON: Listing = { symbol: 'VUSA.LSE', currency: 'GBX' };
const quote = (date: string, price: number, symbol = XETRA.symbol): MarketQuote => ({ symbol, date, price, currency: 'EUR' });

describe('examples from docs/specs/notowania.md', () => {
  const bought = event('buy', '2026-01-10', 1_000, 10);
  const euro = { id: 'EUR@2026-12-21', symbol: 'EUR' as const, date: '2026-12-21', value: 4.25 };

  it('values a fund quoted in euro', () => {
    const known = prices([euro], [quote('2026-12-23', 120)]);
    expect(assetValueOn(asset({ listing: XETRA }), [bought], known, '2026-12-24')).toBe(pln(5_100));
    // Without the exchange rate the purchase price is all that is left.
    expect(assetValueOn(asset({ listing: XETRA }), [bought], { ...known, quote: [] }, '2026-12-24')).toBe(pln(1_000));
  });

  it('values a fund quoted in pence', () => {
    const quotes = parseEodhdPrices(LONDON, [{ date: '2026-12-23', close: 8_000 }]);
    const pound = { id: 'GBP@2026-12-23', symbol: 'GBP' as const, date: '2026-12-23', value: 5 };
    expect(assetValueOn(asset({ listing: LONDON }), [bought], prices([pound], quotes), '2026-12-24')).toBe(pln(4_000));
  });

  it('prefers a typed price until the next session', () => {
    const fund = asset({ currency: 'EUR', listing: XETRA });
    const events = [bought, event('price', '2026-12-23', 118)];
    const known = prices([euro], [quote('2026-12-22', 120), quote('2026-12-23', 121), quote('2026-12-24', 122)]);
    const on = (date: string) => priceOn(fund, events, known, date);
    expect(on('2026-12-22')).toMatchObject({ value: 12_000 * 4.25, source: 'market' });
    expect(on('2026-12-23')).toMatchObject({ value: 11_800 * 4.25, source: 'manual' });
    expect(on('2026-12-24')).toMatchObject({ value: 12_200 * 4.25, source: 'market' });
  });

  it('asks only when the last session is missing', () => {
    expect(lastSession('2026-12-28')).toBe('2026-12-25');
    const assets = [asset({ listing: XETRA })];
    expect(outdatedListings(assets, [quote('2026-12-25', 120)], '2026-12-28')).toEqual([]);
    expect(outdatedListings(assets, [quote('2026-12-23', 120)], '2026-12-28')).toEqual([{ listing: XETRA, from: '2026-12-23' }]);
  });
});

it('asks once about a listing held twice, starting with the most outdated one', () => {
  const assets = [
    asset({ listing: XETRA }),
    asset({ listing: XETRA, account: 'IKE' }),
    asset({ listing: LONDON }),
    asset({ class: 'gold', listing: { symbol: 'GOLD.US', currency: 'USD' } }),
    asset(),
  ];
  expect(outdatedListings(assets, [quote('2026-12-01', 120)], '2026-12-24')).toEqual([
    { listing: LONDON, from: '2024-12-24' },
    { listing: XETRA, from: '2026-12-01' },
  ]);
});

describe('EODHD', () => {
  it('reads prices and skips rows without one', () => {
    const body = [
      { date: '2026-12-22', open: 119, close: 120.5, adjusted_close: 118, volume: 10 },
      { date: '2026-12-23', close: 0 },
      { warning: 'Data is limited by one year as you have free subscription' },
    ];
    expect(parseEodhdPrices(XETRA, body)).toEqual([quote('2026-12-22', 120.5)]);
    expect(() => parseEodhdPrices(XETRA, { message: 'x' })).toThrow();
  });

  it('lists only what the app can convert to PLN', () => {
    const row = { Code: 'VWCE', Exchange: 'XETRA', Name: 'Vanguard FTSE All-World', Currency: 'EUR', previousClose: 120.5, previousCloseDate: '2026-12-23' };
    const found = parseEodhdSearch([
      row,
      { ...row, Code: 'VUSA', Exchange: 'LSE', Currency: 'GBp', previousClose: null },
      { ...row, Exchange: 'ST', Currency: 'SEK' },
      { ...row, Currency: null },
      { Code: 'broken' },
    ]);
    expect(found).toEqual([
      { symbol: 'VWCE.XETRA', currency: 'EUR', name: row.Name, price: 120.5, date: '2026-12-23' },
      { symbol: 'VUSA.LSE', currency: 'GBX', name: row.Name, price: null, date: '2026-12-23' },
    ]);
  });

  it('sends nothing but the symbol, a day and the key', () => {
    expect(eodhdPricesUrl('VWCE.XETRA', '2026-12-01', 'k&y')).toBe(
      'https://eodhd.com/api/eod/VWCE.XETRA?from=2026-12-01&period=d&fmt=json&api_token=k%26y',
    );
    expect(eodhdSearchUrl('a/b?c', 'key')).toBe('https://eodhd.com/api/search/a%2Fb%3Fc?limit=15&fmt=json&api_token=key');
  });
});

describe('Yahoo Finance', () => {
  // The shape of a real answer for PKN.WA and VOD.L, with made-up prices.
  const chart = (currency: string, timestamp: number[], close: (number | null)[], gmtoffset = 3600) => ({
    chart: {
      result: [{ meta: { currency, gmtoffset, regularMarketPrice: 124.62, regularMarketTime: 1798041783 }, timestamp, indicators: { quote: [{ close }] } }],
      error: null,
    },
  });

  it('reads prices with the day at the exchange and skips days without one', () => {
    const body = chart('PLN', [1797926400, 1798012800, 1798012801], [124.5, 124.62000274658203, null]);
    expect(parseYahooPrices('PKN.WAR', body)).toEqual([
      { symbol: 'PKN.WAR', date: '2026-12-22', price: 124.5, currency: 'PLN' },
      { symbol: 'PKN.WAR', date: '2026-12-23', price: 124.62, currency: 'PLN' },
    ]);
    // Midnight in Sydney is still the previous day in UTC.
    expect(parseYahooPrices('X.US', chart('USD', [1797980400], [1], 36_000))[0]!.date).toBe('2026-12-23');
    expect(parseYahooPrices('VOD.LSE', chart('GBp', [1798012800], [126.7], 0))).toEqual([
      { symbol: 'VOD.LSE', date: '2026-12-23', price: 1.267, currency: 'GBP' },
    ]);
    expect(parseYahooPrices('X.US', chart('SEK', [1798012800], [1]))).toEqual([]);
    expect(() => parseYahooPrices('X.US', { chart: { result: null, error: {} } })).toThrow();
  });

  it('uses its own exchange codes', () => {
    for (const [saved, yahoo] of [['PKN.WAR', 'PKN.WA'], ['VWCE.XETRA', 'VWCE.DE'], ['VOD.LSE', 'VOD.L'], ['BRK-B.US', 'BRK-B']] as const) {
      expect(toYahoo(saved)).toBe(yahoo);
      expect(fromYahoo(yahoo)).toBe(saved);
    }
    expect(toYahoo('ABC.KLSE')).toBeNull();
    expect(fromYahoo('PKN.PR')).toBeNull();
  });

  it('finds funds and shares on known exchanges', () => {
    const quotes = [
      { symbol: 'PKN.WA', quoteType: 'EQUITY', longname: 'Orlen S.A.', shortname: 'PKN C.XWAR PLN' },
      { symbol: 'PKN.PR', quoteType: 'EQUITY', longname: 'Orlen S.A.' },
      { symbol: 'BTC-USD', quoteType: 'CRYPTOCURRENCY', shortname: 'Bitcoin USD' },
      { name: 'no symbol' },
    ];
    expect(parseYahooSearch({ quotes })).toEqual([{ symbol: 'PKN.WAR', yahooSymbol: 'PKN.WA', name: 'Orlen S.A.' }]);
    expect(parseYahooListing('PKN.WAR', 'Orlen S.A.', chart('PLN', [], []))).toEqual({
      symbol: 'PKN.WAR', currency: 'PLN', name: 'Orlen S.A.', price: 124.62, date: '2026-12-23',
    });
    expect(parseYahooListing('X.WAR', 'X', chart('CZK', [], []))).toBeNull();
  });

  it('sends nothing but the symbol and days', () => {
    expect(yahooPricesUrl('PKN.WA', '2026-12-14', '2026-12-24')).toBe(
      'https://query1.finance.yahoo.com/v8/finance/chart/PKN.WA?period1=1797206400&period2=1798070400&interval=1d',
    );
    expect(yahooSearchUrl('a&b')).toBe('https://query1.finance.yahoo.com/v1/finance/search?q=a%26b&quotesCount=10&newsCount=0');
  });
});

it('keeps the last price of each month and prefers the fetched one', () => {
  const known = [quote('2026-11-27', 1), quote('2026-12-22', 2)];
  const fetched = [quote('2026-11-30', 3), quote('2026-12-22', 4), quote('2026-12-23', 5), quote('2026-12-23', 6, 'A.US')];
  expect(mergePrices(known, fetched)).toEqual([quote('2026-12-23', 6, 'A.US'), quote('2026-11-30', 3), quote('2026-12-23', 5)]);
});

it('opens assets saved before listings existed', () => {
  const { listing: _, ...old } = asset();
  expect(assetSchema.parse(old)).toEqual(asset());
});

describe('the file on this computer', () => {
  const NOTHING = { source: 'none' as MarketSource, key: null, quotes: [] };
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'hajs-market-'));
  });
  afterEach(() => rm(root, { recursive: true, force: true }));

  it('is encrypted, survives a restart and stays out of the shared folder', async () => {
    const shared = await mkdtemp(join(root, 'shared-'));
    const local = await mkdtemp(join(root, 'local-'));
    const { repository } = await Repository.create(shared, 'mac', 'zmyślone hasło');
    expect(await loadMarket(local, repository)).toEqual(NOTHING);

    const market = { source: 'eodhd' as const, key: 'tajny-klucz', quotes: [quote('2026-12-23', 120)] };
    await saveMarket(local, repository, market);
    const [name] = await readdir(local);
    const text = await readFile(join(local, name!), 'utf8');
    expect(text).not.toMatch(/tajny|VWCE/);
    expect(await readdir(shared)).toEqual(['vault.json']);

    const again = await Repository.unlock(shared, 'mac', 'zmyślone hasło');
    expect(await loadMarket(local, again)).toEqual(market);

    const other = await Repository.create(await mkdtemp(join(root, 'other-')), 'mac', 'inne hasło');
    expect(await loadMarket(local, other.repository)).toEqual(NOTHING);

    await writeFile(join(local, name!), 'zepsute');
    expect(await loadMarket(local, again)).toEqual(NOTHING);
  }, 30_000);
});
