import { expect, it } from 'vitest';
import { amountText, duration, plural, toInput, zl, zlGr } from '../src/renderer/format';

/** Amounts use non-breaking spaces, which tests write as plain ones. */
const plain = (text: string) => text.replaceAll('\u00a0', ' ');

it('picks the Polish plural', () => {
  const instalments = (count: number) => plain(plural(count, 'rata', 'raty', 'rat'));
  expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 102, 112, 122].map(instalments)).toEqual([
    '0 rat', '1 rata', '2 raty', '4 raty', '5 rat', '11 rat', '12 rat', '14 rat', '21 rat', '22 raty', '25 rat', '101 rat', '102 raty', '112 rat', '122 raty',
  ]);
  expect(instalments(1_002)).toBe('1 002 raty');
});

it('describes a duration in years and months', () => {
  expect([1, 3, 12, 13, 24, 65].map((months) => plain(duration(months)))).toEqual(['1 miesiąc', '3 miesiące', '1 rok', '1 rok i 1 miesiąc', '2 lata', '5 lat i 5 miesięcy']);
});

it('writes amounts in whole zlotys', () => {
  expect([0, 99_999, 123_456_789, -123_460].map((grosze) => plain(zl(grosze)))).toEqual(['0 zł', '1 000 zł', '1 234 568 zł', '−1 235 zł']);
});

it('writes amounts with grosze', () => {
  expect([0, 5, 123_456, -99, -100_000].map((grosze) => plain(zlGr(grosze)))).toEqual(['0,00 zł', '0,05 zł', '1 234,56 zł', '−0,99 zł', '−1 000,00 zł']);
});

it('fills amount fields', () => {
  expect([toInput(125_000), toInput(125_050)]).toEqual(['1250', '1250,50']);
  expect([amountText(5_000_000), amountText(12_345)].map(plain)).toEqual(['50 000', '123,45']);
});
