import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planImport, toExpense, type ImportPlan } from '../src/core/import/plan';
import { detectLayout, parseAmount, parseDate, readOperations, type Reading } from '../src/core/import/statement';
import { decodeText, parseCsv, readTable } from '../src/core/import/table';
import type { Expense, Household } from '../src/core/model';
import { emptyHousehold } from '../src/core/model';
import { business, expense, lease, pln } from './helpers';

// Every statement here is made up. The layouts follow docs/specs/import-z-banku.md, not real files.

const TODAY = '2026-12-24';

const read = (text: string): Reading => {
  const table = parseCsv(text);
  return readOperations(table, detectLayout(table));
};
const brief = ({ operations }: Reading) => operations.map(({ date, name, amount }) => [date, name, amount]);

const encode = (text: string, encoding: string) => {
  const decoder = new TextDecoder(encoding);
  const bytes = new Map(Array.from({ length: 256 }, (_, byte) => [decoder.decode(Uint8Array.of(byte)), byte]));
  return Uint8Array.from([...text].map((char) => bytes.get(char)!));
};

const MBANK = `mBank S.A. Bankowość Detaliczna;
#Klient;
ANNA ZMYŚLONA;
#Za okres:;
01.12.2026;24.12.2026;

#Data operacji;#Opis operacji;#Rachunek;#Kategoria;#Kwota;
2026-12-21;"BIEDRONKA 4521 POZNAŃ   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Żywność i chemia domowa";-184,37 PLN;;
2026-12-20;"ZWIERZAK POZNAŃ   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Bez kategorii";-96,00 PLN;;
2026-12-19;"KSIĘGARNIA POD SOWĄ   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Bez kategorii";-54,90 PLN;;
2026-12-18;"PRZELEW WŁASNY";"eKonto 1111 ... 2222";"Bez kategorii";-1 000,00 PLN;;
2026-12-15;"WYNAGRODZENIE";"eKonto 1111 ... 2222";"Wpływy";5 919,88 PLN;;
2026-12-14;"ORLEN STACJA 77   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Paliwo";-250,00 PLN;;
2026-12-10;"SPÓŁDZIELNIA MIESZKANIOWA";"eKonto 1111 ... 2222";"Czynsz i wynajem";-985,40 PLN;;
2026-12-07;"LEASING AUTO";"eKonto 1111 ... 2222";"Bez kategorii";-2 800,00 PLN;;
2026-12-03;"ŻABKA Z1234   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Żywność i chemia domowa";-12,50 PLN;;
2026-12-03;"ŻABKA Z1234   ZAKUP PRZY UŻYCIU KARTY W KRAJU";"eKonto 1111 ... 2222";"Żywność i chemia domowa";-12,50 PLN;;
`;

describe('example from docs/specs/import-z-banku.md', () => {
  const data: Household = {
    ...emptyHousehold(),
    liability: [lease()],
    expense: [
      expense({ name: 'Czynsz', amount: pln(980), date: '2026-07-10', every: 1 }),
      expense({ name: 'Paliwo', category: 'transport', amount: pln(250), date: '2026-12-12' }),
      expense({ name: 'Zwierzak Poznań', category: 'home', amount: pln(70), date: '2026-11-08' }),
    ],
  };
  const { operations, skipped } = read(MBANK);
  const plan = planImport(operations, data, TODAY);
  const fresh = plan.proposals.filter((item) => item.status === 'new');
  const save = ({ proposals }: ImportPlan): Household => ({
    ...data,
    expense: [...data.expense, ...proposals.filter((item) => item.status === 'new').map((item) => toExpense(item, item.category))],
  });

  it('proposes new expenses with categories', () => {
    expect(fresh.map((item) => [item.name, item.amount, item.category, item.recognised])).toEqual([
      ['Biedronka 4521 Poznań', pln(184.37), 'food', true],
      ['Zwierzak Poznań', pln(96), 'home', true],
      ['Księgarnia pod Sową', pln(54.9), 'other', false],
      ['Żabka Z1234', pln(12.5), 'food', true],
      ['Żabka Z1234', pln(12.5), 'food', true],
    ]);
    expect(fresh.reduce((sum, item) => sum + item.amount, 0)).toBe(pln(360.27));
    expect(skipped).toEqual({ income: 1, foreign: 0, unfinished: 0, unreadable: 0 });
  });

  it('leaves out what is already there and transfers between own accounts', () => {
    const left = plan.proposals.filter((item) => item.status !== 'new');
    expect(left.map((item) => [item.name, item.status, item.repeats?.name])).toEqual([
      ['Przelew Własny', 'own', undefined],
      ['Orlen Stacja 77', 'similar', 'Paliwo'],
      ['Spółdzielnia Mieszkaniowa', 'similar', 'Czynsz'],
      ['Leasing Auto', 'similar', 'Leasing'],
    ]);
  });

  it('adds nothing when the file is read again, even after the expense was changed', () => {
    const saved = save(plan);
    const change = (item: Expense) => (item.id.startsWith('bank-') ? { ...item, name: 'Nowa nazwa', amount: item.amount + 1 } : item);
    const edited = { ...saved, expense: saved.expense.map(change) };
    for (const household of [saved, edited]) {
      const again = planImport(operations, household, TODAY);
      expect(again.known).toBe(5);
      expect(again.proposals.filter((item) => item.status === 'new')).toEqual([]);
    }
  });

  it('adds only the new part of a longer statement', () => {
    const longer = MBANK.replace('2026-12-21;"BIEDRONKA', '2026-12-22;"LIDL";"eKonto";"";-20,00 PLN;;\n2026-12-21;"BIEDRONKA');
    const again = planImport(read(longer).operations, save(plan), TODAY);
    expect(again.proposals.filter((item) => item.status === 'new').map((item) => item.name)).toEqual(['Lidl']);
  });
});

it('knows popular shops and services', () => {
  const rows = ['INTERMARCHÉ POZNAŃ', 'POLO MARKET 12', 'POLOMARKET', 'EUROSPAR', 'FLIXBUS.PL', 'TRAFICAR', 'BLABLACAR', 'STORYTEL'];
  const { operations } = read(`Data operacji;Opis operacji;Kwota\n${rows.map((name) => `2026-12-10;${name};-20,00`).join('\n')}`);
  const { proposals } = planImport(operations, emptyHousehold(), TODAY);
  expect(proposals.map((item) => item.category)).toEqual(['food', 'food', 'food', 'food', 'transport', 'transport', 'transport', 'fun']);
});

describe('repeated operations', () => {
  const header = 'Data operacji;Opis operacji;Kwota\n';
  const planFor = (rows: string, known: Expense[]) => planImport(read(header + rows).operations, { ...emptyHousehold(), expense: known }, TODAY).proposals;

  it('uses each existing expense once', () => {
    const plan = planFor('2026-12-10;Kawiarnia;-15,00\n2026-12-11;Kawiarnia;-15,00', [expense({ amount: pln(15), date: '2026-12-11' })]);
    expect(plan.map((item) => [item.date, item.status])).toEqual([['2026-12-11', 'similar'], ['2026-12-10', 'new']]);
  });

  it('notices an imported operation whose description the bank has changed', () => {
    const [first] = planFor('2026-12-10;KINO transakcja w toku;-40,00', []);
    const known = [toExpense(first!, 'fun')];
    expect(planFor('2026-12-10;KINO MUZA;-40,00', known)[0]!.status).toBe('similar');
    // The next day it is simply another visit.
    expect(planFor('2026-12-11;KINO MUZA;-40,00', known)[0]!.status).toBe('new');
  });

  it('accepts small differences only for recurring expenses', () => {
    const near = '2026-12-14;Internet;-101,00';
    expect(planFor(near, [expense({ date: '2026-12-10' })])[0]!.status).toBe('new');
    expect(planFor(near, [expense({ date: '2026-08-10', every: 1 })])[0]!.status).toBe('similar');
    expect(planFor('2026-12-14;Internet;-103,00', [expense({ date: '2026-08-10', every: 1 })])[0]!.status).toBe('new');
    expect(planFor('2026-12-01;Internet;-100,00', [expense({ date: '2026-08-30', every: 1 })])[0]!.status).toBe('similar');
  });
});

describe('contributions and taxes', () => {
  const { operations } = read(`Data operacji;Odbiorca;Tytuł;Kwota
2026-12-20;ZUS;Składki za listopad;-1 788,29
2026-12-19;Urząd Skarbowy w Poznaniu;PIT-36L;-2 500,00
2026-12-18;Zakład Ubezpieczeń Społecznych;Składka;-400,00
2026-12-17;Pit Stop Myjnia;Mycie auta;-40,00`);
  const statuses = (income: Household['income']) => planImport(operations, { ...emptyHousehold(), income }, TODAY).proposals.map((item) => item.status);

  it('leaves them out, because the income is already lower by them', () => {
    expect(statuses([business(20_000)])).toEqual(['tax', 'tax', 'tax', 'new']);
  });

  it('keeps them when the app has no income to take them off', () => {
    expect(statuses([])).toEqual(['new', 'new', 'new', 'new']);
  });
});

describe('layouts of large banks', () => {
  it('PKO BP: unnamed columns with labels', () => {
    const reading = read(`"Data operacji","Data waluty","Typ transakcji","Kwota","Waluta","Saldo po transakcji","Opis transakcji","","","",""
"2026-12-21","2026-12-19","Płatność kartą","-45.90","PLN","+3200.10","Tytuł: 00000074230 74987507","Lokalizacja: Adres: ZABKA Z5512 K.1 Miasto: POZNAN Kraj: POLSKA","Data i czas operacji: 2026-12-19","Oryginalna kwota operacji: 45.90","Numer karty: 425125******1111"
"2026-12-20","2026-12-20","Przelew z rachunku","-120.00","PLN","+3246.00","Rachunek odbiorcy: 11 1111 1111 0000 0000 1111 1111","Nazwa odbiorcy: SZKOŁA TAŃCA","Tytuł: ZAJĘCIA GRUDZIEŃ","",""
"2026-12-10","2026-12-10","Wpływ na konto","+5919.88","PLN","+3366.00","Nazwa nadawcy: FIRMA","Tytuł: PENSJA","","",""`);
    expect(brief(reading)).toEqual([
      ['2026-12-21', 'Zabka Z5512 K.1', pln(45.9)],
      ['2026-12-20', 'Szkoła Tańca', pln(120)],
    ]);
    expect(reading.skipped.income).toBe(1);
  });

  it('Pekao: counterparty and title', () => {
    expect(
      brief(
        read(`Data księgowania;Data waluty;Nadawca / Odbiorca;Adres nadawcy / odbiorcy;Rachunek źródłowy;Rachunek docelowy;Tytułem;Kwota operacji;Waluta;Numer referencyjny;Typ operacji;Kategoria
21.12.2026;20.12.2026;LIDL POZNAŃ;;'11111111111111111111111111;;*********1111;-1 230,55;PLN;'C991;TRANSAKCJA KARTĄ PŁATNICZĄ;Artykuły spożywcze
20.12.2026;20.12.2026;;;'11111111111111111111111111;;OPŁATA ZA KARTĘ;-7,00;PLN;'C992;OPŁATY;Opłaty`),
      ),
    ).toEqual([
      ['2026-12-21', 'Lidl Poznań', pln(1230.55)],
      ['2026-12-20', 'Opłata za Kartę', pln(7)],
    ]);
  });

  it('Erste, formerly Santander: with column names and without them', () => {
    expect(
      brief(read(`Data operacji;Data waluty;Tytuł;Nadawca/Odbiorca;Numer rachunku;Kwota operacji;Saldo po operacji
21-12-2026;21-12-2026;Zakupy;Sklep Pod Lipą;;-30,00;970,00`)),
    ).toEqual([['2026-12-21', 'Sklep Pod Lipą', pln(30)]]);

    const table = parseCsv(`2026-12-24,01-12-2026,'11 1111 1111 0000 0000 1111 1111,ANNA ZMYŚLONA,PLN,"1500,00","870,50",3,
21-12-2026,21-12-2026,DOP. MC 512345******1111 PŁATNOŚĆ KARTĄ 29.50 PLN Kwiaciarnia Róża Poznań,,,"-29,50","870,50",1,
20-12-2026,20-12-2026,Czynsz za grudzień i opłata za parking,WSPÓLNOTA ZMYŚLONA,'22 2222 2222,"-700,00","900,00",2,
10-12-2026,10-12-2026,Zwrot za bilety,JAN PRZYKŁAD,'33 3333 3333,"100,00","1600,00",3,`);
    const layout = detectLayout(table);
    expect(layout).toMatchObject({ header: -1, sure: false, spending: 'negative', columns: { date: 0, title: 2, payee: 3, amount: 5 } });
    expect(brief(readOperations(table, layout))).toEqual([
      ['2026-12-21', 'Kwiaciarnia Róża Poznań', pln(29.5)],
      ['2026-12-20', 'Wspólnota Zmyślona', pln(700)],
    ]);
  });

  it('ING: text above the table and several currency columns', () => {
    expect(
      brief(read(`"Lista transakcji";;;;
"Data wygenerowania dokumentu";"24.12.2026"

"Data transakcji";"Data księgowania";"Dane kontrahenta";"Tytuł";"Nr rachunku";"Nazwa banku";"Szczegóły";"Nr transakcji";"Kwota transakcji (waluta rachunku)";"Waluta";"Kwota blokady/zwolnienie blokady";"Waluta";"Kwota płatności w walucie";"Waluta";"Konto";"Saldo po transakcji";"Waluta"
2026-12-21;2026-12-22;"KSIEGARNIA ATLAS   PRAHA";"Płatność kartą 21.12.2026";'';;"TR.KART";'2026';-86,20;PLN;;;-500,00;CZK;"Konto";1000,00;PLN
"Dokument ma charakter informacyjny";;;;`)),
    ).toEqual([['2026-12-21', 'Ksiegarnia Atlas', pln(86.2)]]);
  });

  it('mBank: the older layout with a separate title', () => {
    expect(
      brief(read(`#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji;
2026-12-21;2026-12-22;ZAKUP PRZY UŻYCIU KARTY;"KINO MUZA/POZNAŃ DATA TRANSAKCJI: 2026-12-21";"  ";'';-44,00;956,00;
;;;;;;#Saldo końcowe;956,00;`)),
    ).toEqual([['2026-12-21', 'Kino Muza/Poznań', pln(44)]]);
  });

  it('Millennium: separate columns for money out and in', () => {
    const reading = read(`"Numer rachunku/karty","Data transakcji","Data rozliczenia","Rodzaj transakcji","Na konto/Z konta","Odbiorca/Zleceniodawca","Opis","Obciążenia","Uznania","Saldo","Waluta"
"PL11","2026-12-21","2026-12-22","TRANSAKCJA KARTĄ PŁATNICZĄ","","","PIEKARNIA ZŁOTY KŁOS POZNAN POL 2026-12-21","-18.40","","981.60","PLN"
"PL11","2026-12-20","2026-12-20","PRZELEW PRZYCHODZĄCY","","FIRMA","PREMIA","","500.00","1000.00","PLN"`);
    expect(reading.operations.map((item) => item.amount)).toEqual([pln(18.4)]);
    expect(reading.skipped).toMatchObject({ income: 1, unreadable: 0 });
  });

  it('Alior: the recipient, and the amount in the currency of the account', () => {
    expect(
      brief(read(`Kryteria transakcji: od 2026-12-01 do 2026-12-24
Data transakcji;Data księgowania;Nazwa nadawcy;Nazwa odbiorcy;Szczegóły transakcji;Kwota operacji;Waluta operacji;Kwota w walucie rachunku;Waluta rachunku;Numer rachunku nadawcy;Numer rachunku odbiorcy
21-12-2026;22-12-2026;ANNA ZMYŚLONA;HOTEL ALPEN;Rezerwacja;-100,00;EUR;-431,20;PLN;1;2`)),
    ).toEqual([['2026-12-21', 'Hotel Alpen', pln(431.2)]]);
  });

  it('Revolut: the fee, other currencies and unfinished operations', () => {
    const reading = read(`Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance
CARD_PAYMENT,Current,2026-12-21 10:11:12,2026-12-22 01:02:03,Bolt,-20.00,0.00,PLN,COMPLETED,80.00
ATM,Current,2026-12-20 10:11:12,2026-12-20 10:11:12,Cash withdrawal,-1000.00,5.00,PLN,COMPLETED,100.00
CARD_PAYMENT,Current,2026-12-19 10:11:12,,Sklep,-9.99,0.00,PLN,REVERTED,
CARD_PAYMENT,Current,2026-12-18 10:11:12,2026-12-18 10:11:12,Louvre,-22.00,0.00,EUR,COMPLETED,10.00
EXCHANGE,Current,2026-12-17 10:11:12,2026-12-17 10:11:12,Exchanged to EUR,-200.00,0.00,PLN,COMPLETED,10.00`);
    expect(brief(reading).slice(0, 2)).toEqual([['2026-12-21', 'Bolt', pln(20)], ['2026-12-20', 'Cash withdrawal', pln(1005)]]);
    expect(reading.skipped).toEqual({ income: 0, foreign: 1, unfinished: 1, unreadable: 0 });
    expect(planImport(reading.operations, emptyHousehold(), TODAY).proposals.map((item) => item.status)).toEqual(['new', 'new', 'own']);
  });

  it('asks about a statement without any minus', () => {
    const layout = detectLayout(parseCsv('Data;Opis;Kwota\n2026-12-21;Sklep;10,00\n2026-12-22;Kino;30,00'));
    expect(layout).toMatchObject({ sure: false, spending: 'negative' });
  });
});

describe('cells', () => {
  it('reads amounts', () => {
    const cases: [string, number | null, string | null][] = [
      ['-1 234,56 PLN', -123456, 'PLN'],
      ['1.234,56', 123456, null],
      ['-1,234.56', -123456, null],
      ['+12.3', 1230, null],
      ['1.005', 100500, null],
      ['1.234.567', 123456700, null],
      ['−7,00 zł', -700, 'PLN'],
      ['-108,2800', -10828, null],
      ['-19.989999999999998', -1999, null],
      ['12 EUR', 1200, 'EUR'],
    ];
    for (const [text, grosze, currency] of cases) expect(parseAmount(text), text).toEqual({ grosze, currency });
    for (const text of ['', '-', 'PLN', '12-34', 'Saldo 12,00']) expect(parseAmount(text), text).toBeNull();
  });

  it('reads dates', () => {
    for (const text of ['2026-12-24', '24.12.2026', '24-12-2026 10:15', '24/12/2026', '20261224', '2026-12-24T08:00:00Z', '46380', '46380.75']) {
      expect(parseDate(text), text).toBe('2026-12-24');
    }
    for (const text of ['', '2026-13-01', '31.02.2026', '12345678', '2026-12-245']) expect(parseDate(text), text).toBeNull();
  });
});

describe('files', () => {
  it('recognises the encoding', () => {
    const text = 'Data;Tytuł;Kwota\n2026-12-01;Zażółć gęślą jaźń, ŚLĄSK;-1,00';
    for (const bytes of [new TextEncoder().encode(text), new TextEncoder().encode(`\ufeff${text}`), encode(text, 'windows-1250'), encode(text, 'iso-8859-2')]) {
      expect(decodeText(bytes)).toBe(text);
    }
  });

  it('keeps separators, quotes and line breaks inside quoted cells', () => {
    expect(parseCsv('a;"b;c";"d ""e"""\r\n1;"2\n3";4\r\n')).toEqual([['a', 'b;c', 'd "e"'], ['1', '2\n3', '4']]);
    // A stray quote must not swallow the rest of the file.
    expect(parseCsv('a;"b;c\n1;2;3')).toEqual([['a', '"b', 'c'], ['1', '2', '3']]);
  });

  it('explains files that are not statements', async () => {
    const problems = { '': 'empty', '%PDF-1.7': 'pdf', 'zwykły tekst': 'unknown', 'PK\u0003\u0004zepsuty': 'unknown' };
    for (const [content, problem] of Object.entries(problems)) {
      await expect(readTable(new TextEncoder().encode(content)), content).rejects.toMatchObject({ problem });
    }
  });

  it('reads the first sheet of a workbook, as BNP Paribas saves it', async () => {
    const table = await readTable(
      zip({
        'xl/workbook.xml': '<workbook><sheets><sheet name="Historia" sheetId="1" r:id="rId7"/><sheet name="Inne" r:id="rId8"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId8" Target="worksheets/b.xml"/><Relationship Id="rId7" Target="worksheets/a.xml"/></Relationships>',
        'xl/sharedStrings.xml': '<sst><si><t>Data transakcji</t></si><si><r><t>Kwo</t></r><r><t xml:space="preserve">ta</t></r></si><si><t>Odbiorca</t></si></sst>',
        'xl/worksheets/a.xml':
          '<x:worksheet><x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>0</x:v></x:c><x:c r="B1" t="s"><x:v>1</x:v></x:c><x:c r="D1" t="s"><x:v>2</x:v></x:c></x:row>' +
          '<x:row r="2"><x:c r="A2" s="3"><x:v>46380</x:v></x:c><x:c r="B2"><x:v>-19.989999999999998</x:v></x:c><x:c r="C2"/><x:c r="D2" t="inlineStr"><x:is><x:t>K&amp;K Kwiaty</x:t></x:is></x:c></x:row></x:sheetData></x:worksheet>',
        'xl/worksheets/b.xml': '<worksheet/>',
      }),
    );
    expect(brief(readOperations(table, detectLayout(table)))).toEqual([['2026-12-24', 'K&K Kwiaty', pln(19.99)]]);
  });
});

/** The smallest ZIP archive that readers accept. Checksums are left empty, because the app does not check them. */
function zip(files: Record<string, string>): Uint8Array {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = Buffer.from(path);
    const data = deflateRawSync(content);
    const sizes = Buffer.alloc(8);
    sizes.writeUInt32LE(data.length, 0);
    sizes.writeUInt32LE(Buffer.byteLength(content), 4);
    const shared = Buffer.concat([Buffer.from([20, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]), sizes, Buffer.from([name.length, 0, 0, 0])]);
    const position = Buffer.alloc(4);
    position.writeUInt32LE(offset);
    directory.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), shared, Buffer.alloc(10), position, name);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), shared, name, data);
    offset += 30 + name.length + data.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, index, end]);
}
