import { dayOf, type IsoDate, type IsoMonth } from '../core/dates';
import { kindOf, type Asset, type AssetKind, type Expense, type Income } from '../core/model';
import type { Group } from '../core/portfolio';

const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const MONTHS_GENITIVE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const monthIndex = (date: string) => Number(date.slice(5, 7)) - 1;

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

/** Whole zlotys: 1 234 zł */
export function zl(grosze: number): string {
  const value = Math.round(grosze / 100);
  return `${value < 0 ? '−' : ''}${group(String(Math.abs(value)))}\u00a0zł`;
}

/** Zlotys and grosze: 1 234,56 zł */
export function zlGr(grosze: number): string {
  const value = Math.abs(Math.round(grosze));
  const cents = String(value % 100).padStart(2, '0');
  return `${grosze < 0 ? '−' : ''}${group(String(Math.floor(value / 100)))},${cents}\u00a0zł`;
}

/** An amount in any currency: 1 234,50 EUR */
export const inCurrency = (hundredths: number, currency: Asset['currency']) =>
  currency === 'PLN' ? zlGr(hundredths) : zlGr(hundredths).replace(/zł$/, currency);

export const number = (value: number, digits = 6) =>
  new Intl.NumberFormat('pl-PL', { maximumFractionDigits: digits }).format(value);

export const percent = (value: number) => `${value.toFixed(1).replace('.', ',')}%`;

/** Text for an amount field, so that it can be edited and parsed back. */
export const toInput = (grosze: number) => (grosze % 100 === 0 ? String(grosze / 100) : (grosze / 100).toFixed(2).replace('.', ','));

/** An amount for a large field, with thousands separated: 50 000 or 123,45. */
export const amountText = (grosze: number) => (grosze % 100 === 0 ? zl(grosze) : zlGr(grosze)).replace(/\u00a0zł$/, '');

export const monthName = (month: IsoMonth) => MONTHS[monthIndex(month)]!;
export const monthYear = (month: string) => `${monthName(month)} ${month.slice(0, 4)}`;
/** For sentences such as "od grudnia 2026". */
export const monthYearGenitive = (month: string) => `${MONTHS_GENITIVE[monthIndex(month)]} ${month.slice(0, 4)}`;
export const dayMonth = (date: IsoDate) => `${dayOf(date)} ${MONTHS_GENITIVE[monthIndex(date)]}`;
export const longDate = (date: IsoDate) => `${dayMonth(date)} ${date.slice(0, 4)}`;

/** Polish plural: 1 rata, 2 raty, 5 rat. */
export function plural(count: number, one: string, few: string, many: string): string {
  const last = count % 10;
  const teen = count % 100 > 11 && count % 100 < 15;
  return `${group(String(count))}\u00a0${count === 1 ? one : last > 1 && last < 5 && !teen ? few : many}`;
}

export function duration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years ? plural(years, 'rok', 'lata', 'lat') : '',
    rest ? plural(rest, 'miesiąc', 'miesiące', 'miesięcy') : '',
  ]
    .filter(Boolean)
    .join(' i ');
}

/** Groups of the breakdown. */
export const GROUP_NAMES: Record<Group, string> = {
  property: 'Nieruchomości',
  fund: 'ETF-y i akcje',
  account: 'Konta i lokaty',
  car: 'Samochody',
  bond: 'Obligacje',
  metal: 'Kruszce',
  other: 'Inne',
};

/** One asset, in forms and next to its name. */
export const KIND_NAMES: Record<AssetKind, string> = {
  checking: 'Konto osobiste',
  savings: 'Konto oszczędnościowe',
  deposit: 'Lokata',
  foreign: 'Konto walutowe',
  account: 'Konto lub lokata',
  etf: 'ETF',
  stock: 'Akcje',
  fund: 'ETF lub akcje',
  bond: 'Obligacje skarbowe',
  property: 'Nieruchomość',
  car: 'Samochód',
  gold: 'Złoto',
  silver: 'Srebro',
  platinum: 'Platyna',
  palladium: 'Pallad',
  metal: 'Inny kruszec',
  other: 'Inne: zegarek, sztuka, kolekcja',
};

/** Many assets of one kind, in the breakdown. */
export const KIND_PLURALS: Record<AssetKind, string> = {
  ...KIND_NAMES,
  checking: 'Konta osobiste',
  savings: 'Konta oszczędnościowe',
  deposit: 'Lokaty',
  foreign: 'Konta walutowe',
  account: 'Pozostałe konta',
  etf: 'ETF-y',
  fund: 'Pozostałe ETF-y i akcje',
};

/** What an asset is, for a line of text: "Lokata", "ETF na IKE" or "Konto IKE". */
export function describeKind(asset: Pick<Asset, 'class' | 'type' | 'account'>): string {
  if (asset.class === 'other') return 'Inne';
  if (asset.account === 'regular') return KIND_NAMES[kindOf(asset)];
  return asset.class === 'account' && asset.type === null ? `Konto ${asset.account}` : `${KIND_NAMES[kindOf(asset)]} na ${asset.account}`;
}

export const CURRENCY_NAMES: Record<Asset['currency'], string> = {
  PLN: 'złoty',
  EUR: 'euro',
  USD: 'dolar amerykański',
  GBP: 'funt szterling',
  CHF: 'frank szwajcarski',
  CZK: 'korona czeska',
  NOK: 'korona norweska',
  SEK: 'korona szwedzka',
  DKK: 'korona duńska',
  HUF: 'forint',
  RON: 'lej rumuński',
  UAH: 'hrywna',
  TRY: 'lira turecka',
  CAD: 'dolar kanadyjski',
  AUD: 'dolar australijski',
  JPY: 'jen',
};

/** Suggestions only. Any other name can be typed. */
export const BANKS = ['Alior Bank', 'BNP Paribas', 'Credit Agricole', 'Erste', 'ING', 'mBank', 'Millennium', 'Pekao', 'PKO BP', 'Revolut', 'VeloBank'];

export const CATEGORY_NAMES: Record<Expense['category'], string> = {
  home: 'Dom',
  food: 'Jedzenie',
  transport: 'Transport',
  instalments: 'Raty',
  fun: 'Przyjemności',
  other: 'Inne',
};

export const REPEAT_NAMES: Record<Expense['every'], string> = {
  0: 'jednorazowo',
  1: 'co miesiąc',
  3: 'co kwartał',
  12: 'co rok',
};

export const INCOME_NAMES: Record<Income['kind'], string> = {
  employment: 'Umowa o pracę, kwota brutto',
  business: 'Działalność gospodarcza',
  rental: 'Najem prywatny, ryczałt',
  other: 'Inny dochód po kosztach, według skali',
};

/** The system asks for less motion, so nothing should wait for an animation. */
export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
