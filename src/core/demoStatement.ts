import { addDays, addMonths, dayInMonth, monthOf, type IsoDate } from './dates';
import { instalmentsOf } from './loans';
import type { Household } from './model';

/** An invented bank statement that fits the demo household, for trying out the import. */
export function demoStatement(data: Household, today: IsoDate): Uint8Array {
  const lastMonth = addMonths(monthOf(today), -1);
  const mortgage = data.liability.find((liability) => liability.id === 'mortgage');
  const instalment = mortgage && instalmentsOf(mortgage).find((row) => monthOf(row.date) === lastMonth);
  const card = 'Płatność kartą';
  const transfer = 'Przelew';
  const rows: [IsoDate, string, string, string, number][] = [
    [addDays(today, -1), card, 'BIEDRONKA 4521 POZNAŃ', '', 184.37],
    [addDays(today, -2), card, 'KSIĘGARNIA POD SOWĄ', '', 54.9],
    [addDays(today, -3), card, 'ORLEN STACJA 77', '', 236.18],
    [addDays(today, -4), transfer, '', 'PRZELEW WŁASNY NA KONTO OSZCZĘDNOŚCIOWE', 1000],
    [addDays(today, -5), card, 'ŻABKA Z1234', '', 12.5],
    [addDays(today, -5), card, 'ŻABKA Z1234', '', 12.5],
    [addDays(today, -7), card, 'APTEKA RUMIANEK', '', 67.4],
    [addDays(today, -9), card, 'CINEMA CITY POZNAŃ', '', 78],
    [addDays(today, -11), card, 'LIDL POZNAŃ', '', 211.03],
    [addDays(today, -13), transfer, 'STUDIO TAŃCA PIRUET', 'ZAJĘCIA', 160],
    [addDays(today, -16), card, 'PKP INTERCITY', '', 98.6],
    [dayInMonth(lastMonth, 10), transfer, 'WSPÓLNOTA MIESZKANIOWA', 'CZYNSZ I MEDIA', 984.6],
    ...(instalment ? [[instalment.date, transfer, '', 'SPŁATA RATY KREDYTU', instalment.payment / 100] as [IsoDate, string, string, string, number]] : []),
  ];
  const money = (value: number) => value.toFixed(2).replace('.', ',');
  const lines = [
    'Data transakcji;Rodzaj transakcji;Odbiorca;Tytuł;Kwota;Waluta',
    ...rows.map(([date, kind, payee, title, amount]) => [date, kind, payee, title, `-${money(amount)}`, 'PLN'].join(';')),
    [addDays(today, -14), transfer, 'FIRMA ZMYŚLONA', 'WYNAGRODZENIE', money(5919.88), 'PLN'].join(';'),
  ];
  return new TextEncoder().encode(lines.join('\n'));
}
