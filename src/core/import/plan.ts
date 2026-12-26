import { addMonths, daysBetween, monthOf, monthsBetween, type IsoDate, type IsoMonth } from '../dates';
import { summariseMonths, type Occurrence } from '../expenses';
import type { Expense, Household } from '../model';
import { BANK_ID, fold, type Operation } from './statement';

type Category = Expense['category'];

/** Known shops and services. The first match wins, so narrower names go first. */
const MERCHANTS: [Category, RegExp][] = [
  ['food', /\b(uber ?eats|bolt ?food|pyszne|glovo|wolt|biedronka|lidl|zabka|auchan|carrefour|kaufland|dino|netto|intermarche|polo ?market|(euro)?spar|stokrotka|lewiatan|aldi|selgros|makro|frisco|delikatesy|piekarnia|cukiernia|restauracja|pizzeria|pizza|sushi|kebab|bistro|cafe|kawiarnia|starbucks|costa|mcdonald ?s?|kfc|burger|subway)\b/],
  ['fun', /\b(netflix|spotify|hbo|disney|youtube|google play|cinema|multikino|helios|kino|teatr|steam|playstation|nintendo|empik|audioteka|legimi|storytel|booking|airbnb|hotel|multisport)\b/],
  ['transport', /\b(orlen|shell|bp|circle ?k|moya|amic|lotos|pkp|intercity|koleje|polregio|koleo|mpk|ztm|mzk|jakdojade|skycash|mpay|uber|bolt|freenow|traficar|flixbus|blablacar|parking|autostrada|e ?toll|ryanair|wizz ?air|lot)\b/],
  ['home', /\b(pge|tauron|enea|energa|e on|pgnig|veolia|wodociagi|orange|t mobile|polkomtel|upc|vectra|netia|inea|czynsz|wspolnota|spoldzielnia|administracja|ikea|leroy|castorama|obi|jysk|agata|black red white)\b/],
  ['instalments', /\b(rata|raty|kredyt\w*|leasing\w*)\b/],
];

const BANK_CATEGORIES: [Category, RegExp][] = [
  ['food', /zywnosc|jedzenie|spozyw|restaurac|groceries/],
  ['instalments', /kredyt|rata|raty|leasing/],
  ['transport', /transport|paliwo|przejazd|samochod|parking|\bauto\b|taxi/],
  ['home', /mieszkan|czynsz|\bdom\b|rachunk|media|energia|prad|gaz\b|internet|telefon|remont/],
  ['fun', /rozrywk|hobby|sport|kultura|podroz|wakacj|wyjscia|ksiazk|multimedia/],
];

const match = (rules: [Category, RegExp][], text: string) => rules.find(([, pattern]) => pattern.test(text))?.[0];

/** Money that only moves between the family's own accounts. */
const OWN_ACCOUNTS =
  /przelew (srodkow )?wlasn|(rachunek|konto) wlasn|miedzy (wlasnymi|swoimi)|na lokate|(zalozenie|otwarcie) lokaty|splata (karty|zadluzenia karty)|konto oszczednosciowe|autooszczedzanie|smart saver|to pocket|^exchange\b|\brevolut\b/;

/** The app already takes these off the family's income. */
const TAX_OFFICES = /\bzus\b|zaklad ubezpieczen spolecznych|urzad skarbowy|przelew podatkowy/;

/** Names that differ only in digits, letter case, accents or punctuation are the same shop. */
export const merchantKey = (name: string) => fold(name).replace(/[\d\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim() || fold(name);

/** `new`: added unless the user objects. The others are left out unless the user wants them. */
export type Status = 'new' | 'similar' | 'own' | 'tax';

export interface Proposal extends Operation {
  merchant: string;
  category: Category;
  /** False when the category is only the default one. */
  recognised: boolean;
  status: Status;
  /** The expense or instalment that this operation seems to repeat. */
  repeats: Occurrence | null;
}

export interface ImportPlan {
  /** Newest first. */
  proposals: Proposal[];
  /** Operations that an earlier import has already added. */
  known: number;
}

function resembles(operation: Operation, known: Occurrence): boolean {
  const days = Math.abs(daysBetween(operation.date, known.date));
  const difference = Math.abs(operation.amount - known.amount);
  if (known.every > 0) return days <= 5 && difference * 50 <= known.amount;
  return difference === 0 && days <= (known.sourceId.startsWith(BANK_ID) ? 0 : 3);
}

/** Pairs operations with what is already in the app, the closest first. Each entry is used once. */
function findRepeats(operations: Operation[], known: Map<IsoMonth, Occurrence[]>): Map<string, Occurrence> {
  const pairs = operations.flatMap((operation) =>
    [-1, 0, 1]
      .flatMap((shift) => known.get(addMonths(monthOf(operation.date), shift)) ?? [])
      .filter((item) => resembles(operation, item))
      .map((item) => ({
        operation,
        item,
        difference: Math.abs(operation.amount - item.amount),
        days: Math.abs(daysBetween(operation.date, item.date)),
      })),
  );
  pairs.sort((a, b) => a.difference - b.difference || a.days - b.days);
  const repeats = new Map<string, Occurrence>();
  const used = new Set<Occurrence>();
  for (const { operation, item } of pairs) {
    if (repeats.has(operation.id) || used.has(item)) continue;
    repeats.set(operation.id, item);
    used.add(item);
  }
  return repeats;
}

export function planImport(operations: Operation[], data: Pick<Household, 'expense' | 'income' | 'liability' | 'paymentMark'>, today: IsoDate): ImportPlan {
  const saved = new Set(data.expense.map((expense) => expense.id));
  const fresh = operations.filter((operation) => !saved.has(operation.id)).sort((a, b) => b.date.localeCompare(a.date));
  if (fresh.length === 0) return { proposals: [], known: operations.length };

  const inFile = new Set(operations.map((operation) => operation.id));
  const first = addMonths(monthOf(fresh.at(-1)!.date), -1);
  const months = Array.from({ length: monthsBetween(first, monthOf(fresh[0]!.date)) + 2 }, (_, index) => addMonths(first, index));
  const others = summariseMonths(data, months, today).map(
    ({ month, occurrences }) => [month, occurrences.filter((item) => !inFile.has(item.sourceId))] as const,
  );
  const repeats = findRepeats(fresh, new Map(others));

  const learned = new Map(
    [...data.expense].sort((a, b) => a.date.localeCompare(b.date)).map((expense) => [merchantKey(expense.name), expense.category]),
  );
  const statusOf = ({ name, note }: Operation): Status => {
    if (OWN_ACCOUNTS.test(fold(note))) return 'own';
    // Without any income in the app nothing was taken off, so the payment is an ordinary expense.
    return data.income.length > 0 && TAX_OFFICES.test(fold(`${name} ${note}`)) ? 'tax' : 'new';
  };
  const proposals = fresh.map((operation): Proposal => {
    const merchant = merchantKey(operation.name);
    const text = `${merchant} ${merchantKey(operation.note)}`;
    const category = learned.get(merchant) ?? match(MERCHANTS, merchant) ?? match(MERCHANTS, text) ?? match(BANK_CATEGORIES, fold(operation.bankCategory));
    const same = repeats.get(operation.id) ?? null;
    return {
      ...operation,
      merchant,
      category: category ?? 'other',
      recognised: category !== undefined,
      status: same ? 'similar' : statusOf(operation),
      repeats: same,
    };
  });
  return { proposals, known: operations.length - fresh.length };
}

export const toExpense = ({ id, name, amount, date }: Operation, category: Category): Expense => ({
  id,
  name,
  category,
  amount,
  date,
  day: null,
  every: 0,
  until: null,
});
