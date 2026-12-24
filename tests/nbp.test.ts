import { expect, it } from 'vitest';
import { nbpUrl, neededSymbols, parseNbp, quotesToSave } from '../src/core/nbp';
import { asset } from './helpers';

it('reads gold prices and exchange rates', () => {
  expect(parseNbp('XAU', [{ data: '2026-12-22', cena: 538.12 }])).toEqual([
    { id: 'XAU@2026-12-22', symbol: 'XAU', date: '2026-12-22', value: 538.12 },
  ]);
  const body = { table: 'A', code: 'EUR', rates: [{ no: '1', effectiveDate: '2026-12-22', mid: 4.2511 }] };
  expect(parseNbp('EUR', body)[0]).toMatchObject({ id: 'EUR@2026-12-22', value: 4.2511 });
  expect(() => parseNbp('EUR', { error: 'x' })).toThrow();
});

it('sends nothing but the symbol', () => {
  expect(nbpUrl('EUR')).toBe('https://api.nbp.pl/api/exchangerates/rates/a/eur/last/255?format=json');
});

it('keeps the last quote of each month and skips known ones', () => {
  const quotes = parseNbp('XAU', [
    { data: '2026-11-27', cena: 1 },
    { data: '2026-11-30', cena: 2 },
    { data: '2026-12-21', cena: 3 },
    { data: '2026-12-22', cena: 4 },
  ]);
  expect(quotesToSave(quotes, []).map((quote) => quote.date)).toEqual(['2026-11-30', '2026-12-22']);
  expect(quotesToSave(quotes, [quotes[1]!]).map((quote) => quote.date)).toEqual(['2026-12-22']);
});

it('asks only for symbols the household uses', () => {
  const assets = [
    asset({ class: 'gold' }),
    asset({ currency: 'EUR' }),
    asset({ currency: 'EUR' }),
    asset({ class: 'account' }),
    // Prices in pence need the exchange rate of the pound.
    asset({ listing: { symbol: 'VUSA.LSE', currency: 'GBX' } }),
  ];
  expect(neededSymbols(assets)).toEqual(['XAU', 'EUR', 'GBP']);
});
