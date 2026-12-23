import { daysBetween, shiftMonths, type IsoDate } from './dates';
import { round } from './money';

/** Polish retail treasury bonds have a face value of 100 PLN. */
export const BOND_FACE_VALUE = 10_000;

/** Value of a purchase with interest capitalised once a year, before tax and early redemption fees. */
export function bondValue(faceValue: number, bought: IsoDate, rates: number[], date: IsoDate): number {
  if (date < bought) return 0;
  let value = faceValue;
  for (let year = 0; ; year++) {
    const rate = (rates[year] ?? rates.at(-1) ?? 0) / 100;
    const start = shiftMonths(bought, year * 12);
    const end = shiftMonths(bought, (year + 1) * 12);
    if (date >= end) {
      value *= 1 + rate;
      continue;
    }
    const length = daysBetween(start, end);
    return round(value * (1 + (rate * daysBetween(start, date)) / length));
  }
}
