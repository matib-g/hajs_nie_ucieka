import { describe, expect, it } from 'vitest';
import { bondValue } from '../src/core/bonds';
import { emptyHousehold } from '../src/core/model';
import { parseMoney } from '../src/core/money';
import {
  allocation,
  assetResult,
  assetValueOn,
  netWorthHistory,
  okiAverage,
  priceOn,
  timeline,
} from '../src/core/portfolio';
import { asset, event, loan, pln, prices } from './helpers';

describe('examples from docs/specs/pierwsza-wersja.md', () => {
  it('capitalises bond interest every year', () => {
    // 183 days into the second year
    expect(bondValue(pln(10_000), '2025-01-10', [6, 5], '2026-07-12')).toBe(pln(10_865.73));
  });

  it('splits assets into classes', () => {
    const shares = allocation([
      { class: 'property', type: null, value: pln(460_000) },
      { class: 'property', type: null, value: pln(230_000) },
      { class: 'fund', type: null, value: pln(115_950) },
      { class: 'account', type: null, value: pln(68_400) },
      { class: 'car', type: null, value: pln(58_000) },
      { class: 'bond', type: null, value: pln(42_300) },
      { class: 'gold', type: null, value: pln(26_900) },
    ]);
    expect(shares.map((share) => share.percent.toFixed(1))).toEqual(['68.9', '11.6', '6.8', '5.8', '4.2', '2.7']);
  });
});

describe('prices', () => {
  const fund = asset();
  const events = [event('buy', '2026-01-10', 1_000, 10), event('price', '2026-03-01', 120)];

  it('uses the last known price and never looks into the future', () => {
    expect(assetValueOn(fund, events, prices(), '2026-01-09')).toBe(0);
    expect(assetValueOn(fund, events, prices(), '2026-02-28')).toBe(pln(1_000));
    expect(assetValueOn(fund, events, prices(), '2026-12-01')).toBe(pln(1_200));
  });

  it('converts foreign prices with the last available rate', () => {
    const quotes = [{ id: 'q', symbol: 'EUR' as const, date: '2026-02-27', value: 4.25 }];
    expect(assetValueOn(asset({ currency: 'EUR' }), events, prices(quotes), '2026-03-01')).toBe(pln(5_100));
  });

  it('prefers a manual price over a quote from the same day', () => {
    const gold = asset({ class: 'gold' });
    const quote = (date: string, value: number) => ({ id: date, symbol: 'XAU' as const, date, value });
    const quotes = [quote('2026-03-01', 500), quote('2026-03-02', 510)];
    expect(priceOn(gold, events, prices(quotes), '2026-03-01')).toMatchObject({ value: pln(120), source: 'manual' });
    expect(priceOn(gold, events, prices(quotes), '2026-03-02')).toMatchObject({ value: pln(510), source: 'quote' });
  });
});

describe('manual values', () => {
  it('keeps the last valuation of a home and drops it after the sale', () => {
    const home = asset({ class: 'property' });
    const events = [
      event('buy', '2020-01-01', 300_000),
      event('value', '2024-01-01', 400_000),
      event('sell', '2026-01-01', 450_000),
    ];
    expect(assetValueOn(home, events, prices(), '2025-01-01')).toBe(pln(400_000));
    expect(assetValueOn(home, events, prices(), '2026-01-01')).toBe(0);
    expect(assetResult(home, events, prices(), '2025-01-01').gain).toBe(pln(100_000));
  });

  it('adds later deposits and withdrawals to an account balance', () => {
    const events = [
      event('value', '2026-01-01', 1_000),
      event('buy', '2026-01-05', 500),
      event('sell', '2026-01-06', 200),
    ];
    expect(assetValueOn(asset({ class: 'account' }), events, prices(), '2026-02-01')).toBe(pln(1_300));
  });
});

it('sells the oldest bonds first', () => {
  const bond = asset({ class: 'bond', bondRates: [0] });
  const events = [
    event('buy', '2025-01-01', 1_000, 10),
    event('buy', '2025-06-01', 500, 5),
    event('sell', '2026-01-01', 1_200, 12),
  ];
  expect(assetValueOn(bond, events, prices(), '2026-02-01')).toBe(pln(300));
});

it('subtracts debts from assets over time', () => {
  const data = emptyHousehold();
  data.asset.push(asset({ class: 'property' }));
  data.assetEvent.push(event('buy', '2026-11-30', 500_000));
  data.liability.push(loan());
  const history = netWorthHistory(data, timeline('2026-12-23', 2));
  expect(history.map((point) => point.date)).toEqual(['2026-10-31', '2026-11-30', '2026-12-23']);
  expect(history.map((point) => point.net)).toEqual([0, pln(500_000), pln(100_000)]);
});

it('averages OKI value over the months that have passed', () => {
  const data = emptyHousehold();
  data.asset.push(asset({ class: 'account', account: 'OKI', personId: 'anna', okiKind: 'savings' }));
  data.assetEvent.push(event('value', '2027-02-10', 3_000));
  expect(okiAverage(data, 'anna', 2027, '2027-03-15')).toEqual({ investment: 0, savings: pln(2_000), other: 0 });
});

it('reads Polish amounts', () => {
  expect(parseMoney('1 234,56 zł')).toBe(123_456);
  expect(parseMoney('12.5')).toBe(1_250);
  expect(parseMoney('1234 PLN')).toBe(123_400);
  expect(parseMoney('1 234,56 ZŁ')).toBe(123_456);
  expect(parseMoney('100 EUR')).toBeNull();
  expect(parseMoney('abc')).toBeNull();
  expect(parseMoney('')).toBeNull();
});
