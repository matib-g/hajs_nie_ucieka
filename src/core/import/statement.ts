import { addDays, isIsoDate, type IsoDate } from '../dates';
import { round } from '../money';
import type { Table } from './table';

/** Lower case without Polish accents, extra spaces and the # that mBank puts before column names. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reads 2026-12-24, 24.12.2026, 20261224 and similar, with or without a time, and Excel day numbers. */
export function parseDate(text: string): IsoDate | null {
  const serial = /^([45]\d{4})(\.\d+)?$/.exec(text);
  if (serial) return addDays('1899-12-30', Number(serial[1]));
  const match = /^(\d{4})([-./]?)(\d{2})\2(\d{2})(?!\d)/.exec(text);
  const reversed = /^(\d{1,2})([-./])(\d{1,2})\2(\d{4})(?!\d)/.exec(text);
  const date = match
    ? `${match[1]}-${match[3]}-${match[4]}`
    : reversed
      ? `${reversed[4]}-${reversed[3]!.padStart(2, '0')}-${reversed[1]!.padStart(2, '0')}`
      : '';
  return isIsoDate(date) ? date : null;
}

/** Reads "-1 234,56 PLN", "1.234,56" or "-1,234.56" into grosze. The currency is null when it is not given. */
export function parseAmount(text: string): { grosze: number; currency: string | null } | null {
  const match = /^([-+−–]?)(\d[\d.,]*)([a-ząćęłńóśźż]{2,3})?$/i.exec(text.replace(/[\s\u00a0\u202f']/g, ''));
  if (!match) return null;
  const digits = match[2]!;
  const last = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
  const mark = digits[last];
  const decimals = digits.length - last - 1;
  // A single kind of mark before exactly three digits, or used many times, separates thousands.
  const mixed = digits.includes('.') && digits.includes(',');
  const isDecimal = last >= 0 && (mixed || (decimals !== 3 && digits.indexOf(mark!) === last));
  const whole = (isDecimal ? digits.slice(0, last) : digits).replace(/[.,]/g, '');
  const value = Number(isDecimal ? `${whole}.${digits.slice(last + 1)}` : whole);
  const currency = match[3]?.toUpperCase() ?? null;
  return {
    grosze: round(value * 100) * (match[1] && match[1] !== '+' ? -1 : 1),
    currency: currency === 'ZŁ' ? 'PLN' : currency,
  };
}

export interface Columns {
  date: number | null;
  amount: number | null;
  currency: number | null;
  payee: number | null;
  title: number | null;
  kind: number | null;
  category: number | null;
  fee: number | null;
  state: number | null;
}

export interface Layout {
  /** Index of the row with column names, or -1 when there is none. */
  header: number;
  columns: Columns;
  /** Columns without a name, where PKO BP keeps the rest of the description. */
  unnamed: number[];
  /** Which amounts are expenses: those with a minus, or every one, as in a separate column for debits. */
  spending: 'negative' | 'all';
  /** False when the user should confirm the columns. */
  sure: boolean;
}

/**
 * Column names of large Polish banks after `fold`, the preferred ones first.
 * The amount in the account's currency goes before the original amount.
 */
const NAMES: Record<Exclude<keyof Columns, 'currency'> | 'debit', RegExp[]> = {
  date: [/^data (transakcji|operacji)/, /^(started date|date started|data rozpoczecia)/, /^data( i godzina)? (za)?ksiegowania/, /^data (rozliczenia|waluty)/, /^(completed date|data zakonczenia|data zrealizowania)/, /^(data|date)$/],
  amount: [/^kwota w walucie rachunku/, /^kwota (transakcji|operacji) \(waluta rachunku\)/, /^kwota (transakcji|operacji)/, /^kwota( w pln| pln| \(pln\))?$/, /^(amount|wartosc)$/],
  debit: [/^(kwota )?obciaz/, /^(wydatki|wyplywy|wyplaty|debit)$/],
  payee: [/^(nazwa )?odbiorc/, /^dane kontrahenta/, /^(nazwa )?kontrahent/, /^(nazwa )?nadawc[ay] ?\/ ?odbiorc/, /^(dane|nazwa) (strony|odbiorcy|adresata)/],
  title: [/^tytul/, /^opis/, /^szczegoly/, /^tresc/, /^description$/],
  kind: [/^(typ|rodzaj)( transakcji| operacji)?$/, /^(type|operacja)$/],
  category: [/^kategoria/],
  fee: [/^(fee|oplata|prowizja)$/],
  state: [/^(state|status|stan)/],
};

const CURRENCY = /^(waluta|currency)/;

function find(names: string[], patterns: RegExp[]): number | null {
  for (const pattern of patterns) {
    const index = names.findIndex((name) => pattern.test(name));
    if (index >= 0) return index;
  }
  return null;
}

/** The currency usually stands right after its amount. */
function currencyFor(names: string[], amount: number | null): number | null {
  const all = names.flatMap((name, index) => (CURRENCY.test(name) ? [index] : []));
  return all.find((index) => amount !== null && index > amount) ?? all[0] ?? null;
}

function namedLayout(table: Table): Layout | null {
  for (const [header, row] of table.slice(0, 100).entries()) {
    const names = row.map(fold);
    const debit = find(names, NAMES.debit);
    const date = find(names, NAMES.date);
    const amount = find(names, NAMES.amount) ?? debit;
    if (date === null || amount === null || names.filter(Boolean).length < 3) continue;
    const spending = amount === debit ? 'all' : 'negative';
    return {
      header,
      columns: {
        date,
        amount,
        currency: currencyFor(names, amount),
        payee: find(names, NAMES.payee),
        title: find(names, NAMES.title),
        kind: find(names, NAMES.kind),
        category: find(names, NAMES.category),
        fee: find(names, NAMES.fee),
        state: find(names, NAMES.state),
      },
      unnamed: Array.from({ length: Math.max(...table.map((cells) => cells.length)) }, (_, index) => index).filter((index) => !names[index]),
      spending,
      sure: true,
    };
  }
  return null;
}

/** For files without column names: finds the date, the amount and the texts by what the cells look like. */
function guessedLayout(table: Table): Layout {
  const isMoney = (cell: string) => /[.,]\d{2}\D*$/.test(cell) && parseAmount(cell) !== null;
  const rows = table.filter((row) => row.some((cell) => parseDate(cell) !== null) && row.some(isMoney));
  const width = Math.max(0, ...rows.map((row) => row.length));
  const indexes = Array.from({ length: width }, (_, index) => index);
  const mostly = (index: number, test: (cell: string) => boolean) => rows.filter((row) => test(row[index] ?? '')).length >= rows.length * 0.9;

  const date = indexes.find((index) => mostly(index, (cell) => parseDate(cell) !== null)) ?? null;
  const money = indexes.filter((index) => mostly(index, isMoney));
  const signed = money.find((index) => rows.some((row) => (parseAmount(row[index] ?? '')?.grosze ?? 0) < 0));
  const length = (index: number) => rows.reduce((total, row) => total + (row[index] ?? '').length, 0);
  const texts = indexes
    .filter((index) => !mostly(index, (cell) => cell === '' || !/\p{L}{3}/u.test(cell)))
    .sort((a, b) => length(b) - length(a));
  const none = { currency: null, kind: null, category: null, fee: null, state: null };
  return {
    header: -1,
    columns: { ...none, date, amount: signed ?? money[0] ?? null, title: texts[0] ?? null, payee: texts[1] ?? null },
    unnamed: [],
    spending: signed === undefined ? 'all' : 'negative',
    sure: false,
  };
}

export function detectLayout(table: Table): Layout {
  const layout = namedLayout(table);
  if (!layout) return guessedLayout(table);
  if (layout.spending === 'all') return layout;
  // Some card statements list charges without a minus. Only the user can tell them from income.
  const amounts = table.slice(layout.header + 1).map((row) => parseAmount(row[layout.columns.amount!] ?? '')?.grosze ?? 0);
  return amounts.some((amount) => amount > 0) && !amounts.some((amount) => amount < 0) ? { ...layout, sure: false } : layout;
}

/** One expense from the statement. */
export interface Operation {
  /** The same for the same operation in every file and on every computer. */
  id: string;
  date: IsoDate;
  /** Positive, in grosze. */
  amount: number;
  name: string;
  /** What the bank wrote, for the user to recognise the operation. */
  note: string;
  bankCategory: string;
}

export interface Reading {
  operations: Operation[];
  /** Skipped rows, by reason. */
  skipped: { income: number; foreign: number; unfinished: number; unreadable: number };
}

const UNFINISHED = /revert|declin|fail|pending|cofn|odrzuc|oczek|anulow|w trakcie/;

/** Phrases that say how something was paid, not where. */
const PAYMENT_PHRASES =
  /(zakup|płatność|transakcja) (przy użyciu karty|kartą|kart|blik)( (w kraju|za granicą|w internecie))?( [\d.,]+ (pln|eur|usd|gbp|chf))?|przelew (zewnętrzny|wewnętrzny|natychmiastowy|ekspresowy)? ?wychodzący|transakcja nierozliczona|data transakcji:? ?[\d.-]*|dop\. (mc|visa)( [\d*]+)?/gi;

const SMALL_WORDS = /(?<![\p{L}\d])(I|W|Z|U|O|NA|ZA|DO|OD|WE|ZE|POD|NAD|DLA|PRZY)(?![\p{L}\d])/gu;

/** Banks write in capitals. Other short words stay as they are, because they are often abbreviations. */
const fromCapitals = (text: string) =>
  text.replace(SMALL_WORDS, (word) => word.toLowerCase()).replace(/\p{Lu}{4,}/gu, (word) => word[0]! + word.slice(1).toLowerCase());

function tidy(text: string): string {
  const clean = text
    .replace(PAYMENT_PHRASES, ' ')
    // Card, account and reference numbers.
    .replace(/(?<!\S)[\d*x]*(\d[\d*x ]{8,}|\*{3,})[\d*x]*(?!\S)/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:/'"-]+|[\s,;:/'"-]+$/g, '');
  if (!/\p{L}/u.test(clean)) return '';
  return (/\p{Ll}/u.test(clean) ? clean : fromCapitals(clean)).slice(0, 120).trim();
}

/** PKO BP labels each part of the description, for example "Nazwa odbiorcy: ..." */
function labelled(cells: string[]): string {
  for (const cell of cells) {
    const place = /^Lokalizacja:?.*?Adres:\s*(.+?)\s*(?:(?:Miasto|Kraj):|$)/i.exec(cell) ?? /^Nazwa (?:odbiorcy|kontrahenta):\s*(.+)$/i.exec(cell);
    if (place) return tidy(place[1]!);
  }
  return '';
}

/** A short, stable hash (cyrb53). It only tells operations of one day and amount apart. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const BANK_ID = 'bank-';

export function readOperations(table: Table, { header, columns, unnamed, spending }: Layout): Reading {
  const reading: Reading = { operations: [], skipped: { income: 0, foreign: 0, unfinished: 0, unreadable: 0 } };
  const { skipped } = reading;
  const seen = new Map<string, number>();
  for (const row of table.slice(header + 1)) {
    const cell = (index: number | null) => (index === null ? '' : (row[index] ?? ''));
    const date = parseDate(cell(columns.date));
    const amount = parseAmount(cell(columns.amount));
    if (!date || !amount) {
      // An empty amount means money in, when debits have their own column. Other rows are sums and notes of the bank.
      if (date && spending === 'all' && cell(columns.amount) === '') skipped.income++;
      else if (date && columns.amount !== null) skipped.unreadable++;
      continue;
    }
    if (amount.grosze === 0) continue;
    if (UNFINISHED.test(fold(cell(columns.state)))) {
      skipped.unfinished++;
      continue;
    }
    if (spending === 'negative' && amount.grosze > 0) {
      skipped.income++;
      continue;
    }
    if ((amount.currency ?? (cell(columns.currency).toUpperCase() || 'PLN')) !== 'PLN') {
      skipped.foreign++;
      continue;
    }

    const details = unnamed.map(cell).filter(Boolean);
    const texts = [cell(columns.title), ...details];
    const total = Math.abs(amount.grosze) + Math.abs(parseAmount(cell(columns.fee))?.grosze ?? 0);
    // Dates and amounts are left out, because banks add and correct them later.
    const content = fold(row.filter((value) => parseDate(value) === null && parseAmount(value) === null).join(' '));
    const base = `${BANK_ID}${date}-${total}-${hash(content)}`;
    const repeat = seen.get(base) ?? 0;
    seen.set(base, repeat + 1);
    reading.operations.push({
      id: `${base}-${repeat}`,
      date,
      amount: total,
      name: labelled(texts) || tidy(cell(columns.payee).split(/\s{2,}|\n/)[0]!) || tidy(cell(columns.title)) || tidy(cell(columns.kind)) || 'Operacja z banku',
      note: [cell(columns.kind), cell(columns.payee), ...texts].filter(Boolean).join(', ').replace(/\s+/g, ' '),
      bankCategory: cell(columns.category),
    });
  }
  return reading;
}
