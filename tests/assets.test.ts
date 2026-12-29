import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { availableSavings } from '../src/core/forecast';
import { outdatedListings } from '../src/core/market';
import { ASSET_CLASSES, ASSET_TYPES, assetSchema, emptyHousehold, fromKind, kindOf, needsType, type Asset, type Quote } from '../src/core/model';
import { neededSymbols, parseNbp } from '../src/core/nbp';
import { allocation, assetResult, assetValueOn, eventsOf, netWorthHistory, newMoney, priceOn } from '../src/core/portfolio';
import { toYahoo } from '../src/core/yahoo';
import { Repository } from '../src/storage/repository';
import { asset, event, pln, prices } from './helpers';

const rate = (symbol: Quote['symbol'], date: string, value: number): Quote => ({ id: `${symbol}@${date}`, symbol, date, value });

describe('examples from docs/specs/rodzaje-aktywow.md', () => {
  const euro = asset({ class: 'foreign', currency: 'EUR' });
  const known = prices([rate('EUR', '2026-12-01', 4.25), rate('EUR', '2026-12-20', 4.3)]);

  it('converts a foreign account with the rate of the day', () => {
    const events = [event('value', '2026-12-05', 1_200), event('buy', '2026-12-20', 300)];
    expect(assetValueOn(euro, events, known, '2026-12-10')).toBe(pln(5_100));
    expect(assetValueOn(euro, events, known, '2026-12-20')).toBe(pln(6_450));
    // Only the deposit is new money, the rest of the change comes from the rate.
    expect(newMoney(euro, events, known, '2026-12-10')).toBe(pln(1_290));
    expect(newMoney(euro, [...events, event('sell', '2026-12-21', 100)], known, '2026-12-10')).toBe(pln(860));
  });

  it('values silver from dollars for an ounce', () => {
    const silver = asset({ class: 'metal', type: 'silver' });
    const events = [event('buy', '2026-12-01', 2_000, 500)];
    const quote = { symbol: 'XAGUSD.FOREX', date: '2026-12-22', price: 40, currency: 'USD' as const };
    const market = prices([rate('USD', '2026-12-22', 4)], [quote]);
    expect(assetValueOn(silver, events, market, '2026-12-23')).toBe(pln(2_572.06));
    expect(priceOn(silver, events, market, '2026-12-23')?.source).toBe('market');
    // Without a source of prices it is worth what was paid, or what somebody typed for a gram.
    expect(assetValueOn(silver, events, prices(), '2026-12-23')).toBe(pln(2_000));
    expect(assetValueOn(silver, [...events, event('price', '2026-12-10', 5)], prices(), '2026-12-23')).toBe(pln(2_500));
    // A quote of one metal says nothing about another.
    expect(assetValueOn(asset({ class: 'metal', type: 'platinum' }), events, market, '2026-12-23')).toBe(pln(2_000));
  });

  it('splits groups into kinds', () => {
    const shares = allocation([
      { class: 'account', type: 'checking', value: pln(1_000) },
      { class: 'account', type: 'savings', value: pln(2_000) },
      { class: 'account', type: 'deposit', value: pln(3_000) },
      { class: 'foreign', type: null, value: pln(500) },
      { class: 'fund', type: 'stock', value: pln(1_000) },
      { class: 'fund', type: 'etf', value: pln(1_500) },
      { class: 'metal', type: 'silver', value: pln(250) },
      { class: 'gold', type: null, value: pln(500) },
      { class: 'other', type: null, value: pln(250) },
    ]);
    expect(shares.map(({ group, percent }) => [group, percent])).toEqual([['fund', 25], ['account', 65], ['metal', 7.5], ['other', 2.5]]);
    expect(shares.map(({ parts }) => parts.map(({ kind, percent }) => [kind, percent]))).toEqual([
      [['etf', 15], ['stock', 10]],
      [['checking', 10], ['savings', 20], ['deposit', 30], ['foreign', 5]],
      [['gold', 5], ['silver', 2.5]],
      [['other', 2.5]],
    ]);
  });
});

describe('foreign accounts', () => {
  const euro = asset({ class: 'foreign', currency: 'EUR' });

  it('use the oldest known rate before it, and are worth nothing only without any rate', () => {
    const events = [event('value', '2025-01-01', 100)];
    expect(assetValueOn(euro, events, prices([rate('EUR', '2026-01-02', 4.2), rate('EUR', '2026-02-02', 4.4)]), '2025-06-01')).toBe(pln(420));
    expect(assetValueOn(euro, events, prices([rate('USD', '2025-01-01', 4)]), '2025-06-01')).toBe(0);
  });

  it('never report a gain, because the deposits are in another currency', () => {
    const known = prices([rate('EUR', '2026-01-01', 4)]);
    expect(assetResult(euro, [event('buy', '2026-01-01', 100)], known, '2026-02-01')).toEqual({ value: pln(400), cost: null, gain: null });
  });

  it('count as savings', () => {
    const data = { ...emptyHousehold(), asset: [euro], assetEvent: [event('value', '2026-01-01', 100)], quote: [rate('EUR', '2026-01-01', 4)] };
    expect(availableSavings(data, '2026-02-01')).toBe(pln(400));
  });
});

it('keeps the last valuation of other things and drops it after the sale', () => {
  const watch = asset({ class: 'other' });
  const events = [event('value', '2026-01-01', 8_000), event('sell', '2026-06-01', 9_000)];
  expect(assetValueOn(watch, events, prices(), '2026-05-01')).toBe(pln(8_000));
  expect(assetValueOn(watch, events, prices(), '2026-06-01')).toBe(0);
});

it('asks for the quotes that foreign accounts and metals need', () => {
  const silver = asset({ class: 'metal', type: 'silver' });
  expect(neededSymbols([asset({ class: 'foreign', currency: 'CZK' }), silver, asset({ class: 'other' })])).toEqual(['CZK', 'USD']);
  expect(outdatedListings([silver, silver], [], '2026-12-24')).toEqual([{ listing: { symbol: 'XAGUSD.FOREX', currency: 'USD' }, from: '2024-12-24' }]);
  expect(['XAGUSD.FOREX', 'XPTUSD.FOREX', 'XPDUSD.FOREX', 'EURUSD.FOREX'].map(toYahoo)).toEqual(['SI=F', 'PL=F', 'PA=F', null]);
  expect(parseNbp('JPY', { rates: [{ effectiveDate: '2026-12-22', mid: 0.025435 }] })[0]).toMatchObject({ symbol: 'JPY', value: 0.025435 });
});

it('names every asset by one kind', () => {
  for (const kind of [...ASSET_CLASSES, ...ASSET_TYPES]) expect(kindOf(fromKind(kind))).toBe(kind);
  expect(fromKind('deposit')).toEqual({ class: 'account', type: 'deposit' });
  expect(fromKind('palladium')).toEqual({ class: 'metal', type: 'palladium' });
  const waiting = (patch: Partial<Asset>) => needsType(asset(patch));
  expect([waiting({ class: 'account' }), waiting({ class: 'fund', account: 'IKE' }), waiting({ class: 'account', type: 'savings' })]).toEqual([true, true, false]);
  // One balance of a whole IKE account needs no type, and neither does a flat.
  expect([waiting({ class: 'account', account: 'IKE' }), waiting({ class: 'property' })]).toEqual([false, false]);
});

it('opens a wallet saved by version 0.2.0 with the same amounts, and takes new kinds next to the old ones', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'hajs-old-'));
  try {
    // Written by the code of 0.2.0. All data in it is made up.
    await cp(join(import.meta.dirname, 'fixtures/wallet-0.2.0'), folder, { recursive: true });
    const repository = await Repository.unlock(folder, 'mac', null);
    const { household, unreadable } = repository.state();
    expect(unreadable).toEqual([]);
    const values = household.asset.map((item) => [item.name, item.type, item.bank, assetValueOn(item, eventsOf(household, item.id), household, '2026-12-23')]);
    expect(values).toEqual([
      ['Lokata na wakacje', null, null, pln(12_000)],
      ['ETF na cały świat', null, null, pln(5_100)],
      ['Złote monety', null, null, pln(5_000)],
      ['Obligacje', null, null, expect.any(Number)],
      ['Mieszkanie', null, null, pln(400_000)],
      ['Samochód', null, null, pln(30_000)],
    ]);
    const before = netWorthHistory(household, ['2026-12-23']);

    const deposit = household.asset[0]!;
    await repository.save([{ type: 'asset', id: deposit.id, data: { ...deposit, type: 'deposit', bank: 'Zmyślony Bank' } }]);
    const again = (await Repository.unlock(folder, 'mac', null)).state();
    expect(again.household.asset.find((item) => item.id === deposit.id)).toMatchObject({ type: 'deposit', bank: 'Zmyślony Bank', name: 'Lokata na wakacje' });
    expect(netWorthHistory(again.household, ['2026-12-23'])).toEqual(before);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

it('fills in what assets from older versions do not say', () => {
  const { type: _type, bank: _bank, ...old } = asset({ class: 'account' });
  expect(assetSchema.parse(old)).toEqual(asset({ class: 'account' }));
});
