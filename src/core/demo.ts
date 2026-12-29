import { addMonths, dayInMonth, monthOf, yearOf, type IsoDate } from './dates';
import { annuity } from './loans';
import { emptyHousehold, type AssetEvent, type Expense, type Household, type Limit } from './model';
import { fromPln, round } from './money';

/** Opening balance that amortises to `end` after `count` equal instalments. */
function openingBalance(end: number, payment: number, percent: number, count: number): number {
  let balance = end;
  for (let index = 0; index < count; index++) balance = round((balance + payment) / (1 + percent / 1200));
  return balance;
}

/** An invented family. All dates are relative to today, so the demo never gets old. */
export function demoHousehold(today: IsoDate): Household {
  const data = emptyHousehold();
  const thisMonth = monthOf(today);
  /** A day in a month counted from now; never later than today for past data. */
  const at = (month: number, day: number): IsoDate => {
    const date = dayInMonth(addMonths(thisMonth, month), day);
    return month <= 0 && date > today ? today : date;
  };

  data.person.push({ id: 'anna', name: 'Anna' }, { id: 'piotr', name: 'Piotr' });
  data.taxSettings.push({ id: 'tax', joint: true, deductIkze: true });
  const child = (id: string, name: string, birthDate: IsoDate) =>
    data.child.push({ id, name, birthDate, parentIds: ['anna', 'piotr'], studyUntil: null, disabled: false });
  child('zosia', 'Zosia', dayInMonth(addMonths(thisMonth, -113), 14));
  child('stas', 'Staś', dayInMonth(addMonths(thisMonth, -62), 3));

  const base = { type: null, bank: null, account: 'regular', personId: null, currency: 'PLN', okiKind: 'investment', bondRates: [], listing: null } as const;
  data.asset.push(
    { ...base, id: 'flat', name: 'Mieszkanie', class: 'property', bondRates: [] },
    { ...base, id: 'studio', name: 'Kawalerka na wynajem', class: 'property', bondRates: [] },
    { ...base, id: 'ike', name: 'ETF na IKE Anny', class: 'fund', type: 'etf', account: 'IKE', personId: 'anna', bondRates: [] },
    { ...base, id: 'ikze', name: 'ETF na IKZE Piotra', class: 'fund', type: 'etf', account: 'IKZE', personId: 'piotr', bondRates: [] },
    { ...base, id: 'checking', name: 'Konto wspólne', class: 'account', type: 'checking', bank: 'mBank', bondRates: [] },
    { ...base, id: 'savings', name: 'Oszczędności', class: 'account', type: 'savings', bank: 'ING', bondRates: [] },
    { ...base, id: 'deposit', name: 'Lokata na remont', class: 'account', type: 'deposit', bank: 'mBank', bondRates: [] },
    { ...base, id: 'euro', name: 'Konto w euro', class: 'foreign', currency: 'EUR', personId: 'anna', bank: 'Revolut', bondRates: [] },
    { ...base, id: 'car', name: 'Samochód', class: 'car', personId: 'piotr', bondRates: [] },
    { ...base, id: 'bonds', name: 'Obligacje skarbowe', class: 'bond', bondRates: [6, 5] },
    { ...base, id: 'gold', name: 'Złoto', class: 'gold', bondRates: [] },
  );

  let next = 0;
  const event = (assetId: string, kind: AssetEvent['kind'], date: IsoDate, amount: number, units = 0) =>
    data.assetEvent.push({ id: `demo-${next++}`, assetId, kind, date, amount: fromPln(amount), units });
  const prices = (assetId: string, values: number[]) =>
    values.forEach((value, index) => event(assetId, 'price', at(index - values.length + 1, 31), value));
  const buy = (assetId: string, month: number, day: number, units: number, price: number) =>
    event(assetId, 'buy', at(month, day), units * price, units);

  event('flat', 'buy', at(-91, 14), 318_000);
  [[-24, 432_000], [-18, 438_000], [-12, 446_000], [-6, 452_000], [0, 460_000]].forEach(([month, value]) =>
    event('flat', 'value', at(month!, 1), value!),
  );
  event('studio', 'buy', at(-45, 3), 198_000);
  [[-24, 214_000], [-18, 219_000], [-12, 223_000], [-6, 226_000], [0, 230_000]].forEach(([month, value]) =>
    event('studio', 'value', at(month!, 1), value!),
  );
  event('car', 'buy', at(-54, 20), 89_000);
  [[-26, 74_000], [-14, 65_500], [-2, 58_000]].forEach(([month, value]) => event('car', 'value', at(month!, 1), value!));

  prices('ike', [158, 161, 160, 148, 145, 147, 150, 156, 159, 163, 168, 171, 173, 175, 170, 174, 181, 185, 190, 188, 194, 200, 203, 207, 210.5]);
  buy('ike', -25, 12, 167, 132);
  buy('ike', -22, 12, 40, 160);
  buy('ike', -18, 9, 40, 150);
  buy('ike', -14, 14, 40, 168);
  buy('ike', -11, 15, 40, 175);
  buy('ike', -7, 11, 40, 185);
  buy('ike', -3, 8, 33, 200);
  prices('ikze', [101, 103, 102, 96, 94, 95, 97, 100, 102, 104, 107, 109, 111, 113.04, 110, 112, 115, 117, 119, 118, 121, 123, 125, 126, 127]);
  buy('ikze', -25, 12, 100, 88);
  buy('ikze', -21, 18, 50, 96);
  buy('ikze', -11, 7, 100, 113.04);
  buy('gold', -25, 12, 30, 318);
  buy('gold', -13, 21, 20, 468);
  event('bonds', 'buy', at(-21, 12), 20_000, 200);
  event('bonds', 'buy', at(-10, 10), 19_500, 195);
  [41200, 43900, 40100, 44800, 47300, 45900, 49200, 46100, 43800, 48500, 51200, 50400, 47900, 52300, 49800, 54100, 57600, 55200, 59300, 56700, 54900, 60800, 63500, 62100, 68400].forEach(
    (total, index) => {
      // One total split between the accounts, so that each of them has a history of its own.
      const checking = 4_000 + (total % 5_000);
      const deposit = index >= 10 ? 20_000 : 0;
      const euro = index >= 14 ? 5_100 : 0;
      const date = at(index - 24, 20);
      event('checking', 'value', date, checking);
      event('savings', 'value', date, total - checking - deposit - euro);
    },
  );
  event('deposit', 'value', at(-14, 20), 20_000);
  event('euro', 'value', at(-10, 20), 1_200);
  [4.31, 4.29, 4.3, 4.28, 4.27, 4.29, 4.26, 4.27, 4.25, 4.24, 4.25].forEach((value, index) => {
    const date = at(index - 10, 31);
    data.quote.push({ id: `EUR@${date}`, symbol: 'EUR', date, value });
  });
  [345, 352, 368, 382, 405, 408, 402, 401, 405, 428, 455, 468, 480, 495, 512, 505, 498, 503, 509, 515, 520, 526, 530, 534, 538].forEach(
    (value, index) => {
      const date = at(index - 24, 31);
      data.quote.push({ id: `XAU@${date}`, symbol: 'XAU', date, value });
    },
  );

  const mortgage = fromPln(400_000);
  data.liability.push(
    {
      id: 'mortgage',
      name: 'Kredyt hipoteczny',
      kind: 'mortgage',
      firstPayment: dayInMonth(addMonths(thisMonth, -23), 5),
      loan: {
        principal: openingBalance(mortgage, annuity(mortgage, 6.5, 300), 6.5, 24),
        months: 324,
        payments: 'equal',
        rates: [
          { from: dayInMonth(addMonths(thisMonth, -24), 1), percent: 6.5 },
          { from: dayInMonth(addMonths(thisMonth, 1), 1), percent: 7 },
        ],
        overpayments: [],
      },
    },
    {
      id: 'car-lease',
      name: 'Leasing drugiego auta',
      kind: 'lease',
      firstPayment: dayInMonth(addMonths(thisMonth, -20), 5),
      lease: {
        assetValue: fromPln(72_000),
        initialFee: fromPln(14_400),
        instalment: fromPln(1_400),
        months: 48,
        buyout: fromPln(800),
      },
    },
    {
      id: 'cash-loan',
      name: 'Kredyt gotówkowy',
      kind: 'cash',
      firstPayment: dayInMonth(addMonths(thisMonth, -23), 5),
      loan: {
        // 39 instalments of 900 PLN
        principal: openingBalance(0, fromPln(900), 11, 39),
        months: 39,
        payments: 'equal',
        rates: [{ from: dayInMonth(addMonths(thisMonth, -24), 1), percent: 11 }],
        overpayments: [],
      },
    },
  );

  const started = dayInMonth(addMonths(thisMonth, -40), 1);
  data.income.push(
    { id: 'job-anna', name: 'Praca Anny', kind: 'employment', personId: 'anna', monthly: fromPln(8_200), from: started, to: null },
    { id: 'job-piotr', name: 'Praca Piotra', kind: 'employment', personId: 'piotr', monthly: fromPln(14_000), from: started, to: null },
    { id: 'rent', name: 'Wynajem kawalerki', kind: 'rental', personId: 'piotr', monthly: fromPln(1_500), from: started, to: null },
  );
  const newYear = `${yearOf(today)}-01-01`;
  const contribution = (id: string, personId: string, account: 'IKE' | 'IKZE', amount: number) =>
    data.contribution.push({ id, personId, account, date: newYear, amount: fromPln(amount) });
  contribution('ike-anna', 'anna', 'IKE', 21_000);
  contribution('ike-piotr', 'piotr', 'IKE', 28_260);
  contribution('ikze-anna', 'anna', 'IKZE', 4_500);
  contribution('ikze-piotr', 'piotr', 'IKZE', 11_304);

  const spend = (name: string, category: Expense['category'], amount: number, date: IsoDate, every: Expense['every'] = 0) =>
    data.expense.push({ id: `demo-${next++}`, name, category, amount: fromPln(amount), date, day: null, every, until: null });
  const month = (offset: number, day: number) => dayInMonth(addMonths(thisMonth, offset), day);
  spend('Czynsz i media', 'home', 980, month(-23, 10), 1);
  spend('Internet i telefony', 'home', 165, month(-23, 15), 1);
  spend('Filmy i muzyka', 'fun', 89, month(-23, 28), 1);
  spend('Ubezpieczenie auta', 'transport', 1_840, month(-9, 12), 12);
  [2410, 1980, 2530, 2475, 2590, 2140].forEach((amount, index) => spend('Zakupy spożywcze', 'food', amount, month(index - 5, 20)));
  [520, 910, 480, 545, 505, 430].forEach((amount, index) => spend('Paliwo', 'transport', amount, month(index - 5, 18)));
  spend('Wakacje nad morzem', 'fun', 6_400, month(-4, 8));
  spend('Opony zimowe', 'transport', 1_650, month(-1, 4));
  spend('Prezenty', 'other', 1_200, month(0, 14));
  spend('Kolacja z przyjaciółmi', 'fun', 350, month(0, 31));
  spend('Nowa pralka', 'home', 2_300, month(1, 16));
  spend('Narty', 'fun', 4_200, month(2, 6));
  spend('Remont łazienki', 'home', 9_800, month(4, 12));

  const limit = (category: Limit['category'], amount: number, from: IsoDate) =>
    data.limit.push({ id: `${category}@${monthOf(from)}`, category, from, amount: fromPln(amount) });
  limit('home', 1_200, month(-3, 1));
  limit('food', 2_400, month(-3, 1));
  limit('food', 2_600, month(0, 1));
  limit('transport', 500, month(-3, 1));
  limit('fun', 400, month(-3, 1));
  limit('other', 1_000, month(-3, 1));

  const goal = (id: string, name: string, target: number, due: IsoDate | null, assetIds: string[] = [], closed: IsoDate | null = null) =>
    data.goal.push({ id, name, target: fromPln(target), due, assetIds, closed });
  const save = (goalId: string, amount: number, date: IsoDate) =>
    data.goalEntry.push({ id: `demo-${next++}`, goalId, date, kind: 'deposit', amount: fromPln(amount) });
  goal('trip', 'Wakacje w Chorwacji', 12_000, month(7, 1));
  save('trip', 1_500, month(-5, 6));
  [-4, -3, -2, -1].forEach((offset) => save('trip', 900, month(offset, 6)));
  goal('cushion', 'Poduszka finansowa', 60_000, null);
  save('cushion', 30_000, month(-12, 6));
  for (let offset = -11; offset < 0; offset++) save('cushion', 1_200, month(offset, 6));
  goal('ike-goal', '100 tysięcy na IKE Anny', 100_000, `${yearOf(today) + 2}-12-31`, ['ike']);
  goal('bike', 'Rower dla Piotra', 4_500, month(-2, 1), [], month(-3, 24));
  [-6, -5, -4].forEach((offset) => save('bike', 1_500, month(offset, 6)));
  return data;
}
