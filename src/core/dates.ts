/** Dates are ISO strings (YYYY-MM-DD), so plain string comparison orders them. */
export type IsoDate = string;
/** YYYY-MM */
export type IsoMonth = string;

const pad = (value: number, size = 2) => String(value).padStart(size, '0');

export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8));
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(text.slice(0, 7));
}

export function today(now = new Date()): IsoDate {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const monthOf = (date: IsoDate): IsoMonth => date.slice(0, 7);
export const yearOf = (date: string): number => Number(date.slice(0, 4));
export const dayOf = (date: IsoDate): number => Number(date.slice(8));

export function daysInMonth(month: IsoMonth): number {
  return new Date(Date.UTC(yearOf(month), Number(month.slice(5, 7)), 0)).getUTCDate();
}

const monthIndex = (month: string) => yearOf(month) * 12 + Number(month.slice(5, 7)) - 1;

export function addMonths(month: IsoMonth, count: number): IsoMonth {
  const index = monthIndex(month) + count;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`;
}

/** Whole calendar months from one month to another, ignoring days. */
export function monthsBetween(from: string, to: string): number {
  return monthIndex(to) - monthIndex(from);
}

/** The given day in a month, or the month's last day when it is shorter. */
export function dayInMonth(month: IsoMonth, day: number): IsoDate {
  return `${month}-${pad(Math.min(day, daysInMonth(month)))}`;
}

/** Moves by calendar months, always counting from the original day of the month. */
export function shiftMonths(date: IsoDate, count: number): IsoDate {
  return dayInMonth(addMonths(monthOf(date), count), dayOf(date));
}

/** How many times a whole month fits between two dates. Negative when `to` is earlier. */
export function fullMonths(from: IsoDate, to: IsoDate): number {
  const months = monthsBetween(from, to);
  return shiftMonths(from, months) > to ? months - 1 : months;
}

export const endOfMonth = (month: IsoMonth): IsoDate => dayInMonth(month, 31);

const toUtc = (date: IsoDate) => Date.UTC(yearOf(date), Number(date.slice(5, 7)) - 1, dayOf(date));

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

export function addDays(date: IsoDate, count: number): IsoDate {
  return new Date(toUtc(date) + count * 86_400_000).toISOString().slice(0, 10);
}
