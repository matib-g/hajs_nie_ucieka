import { expect, type ElectronApplication, type Page } from '@playwright/test';
import { amount, createWallet, goTo, test, unlockWallet } from './app';

const SEARCH = 'Nazwa spółki lub ETF-u, symbol albo ISIN';

/** Answers like EODHD, Yahoo and NBP with made-up prices, and returns the addresses the app asked for. */
async function fakeInternet(app: ElectronApplication): Promise<() => Promise<string[]>> {
  await app.evaluate(({ net }) => {
    const asked: string[] = ((globalThis as Record<string, unknown>)['asked'] = []);
    const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
    net.fetch = (input) => {
      const url = new URL(String(input));
      asked.push(url.href);
      if (url.hostname === 'api.nbp.pl') {
        return Promise.resolve(Response.json({ rates: [{ effectiveDate: day(20), mid: 4 }, { effectiveDate: day(1), mid: 4.25 }] }));
      }
      if (url.hostname === 'query1.finance.yahoo.com') {
        if (url.searchParams.get('q') === 'zmyślona spółka') {
          return Promise.resolve(Response.json({ quotes: [{ symbol: 'ZMS.WA', quoteType: 'EQUITY', longname: 'Zmyślona Spółka S.A.' }] }));
        }
        if (url.pathname.endsWith('/search')) {
          return Promise.resolve(Response.json({ quotes: [{ symbol: 'ZMYS.DE', quoteType: 'ETF', longname: 'Zmyślony ETF Świat' }] }));
        }
        const noon = (ago: number) => Date.parse(`${day(ago)}T12:00:00Z`) / 1000;
        const meta = { currency: url.pathname.endsWith('.WA') ? 'PLN' : 'EUR', gmtoffset: 3600, regularMarketPrice: 120, regularMarketTime: noon(1) };
        const row = { meta, timestamp: [noon(5), noon(1)], indicators: { quote: [{ close: [110, 120] }] } };
        return Promise.resolve(Response.json({ chart: { result: [row], error: null } }));
      }
      if (url.searchParams.get('api_token') !== 'dobry-klucz') return Promise.resolve(new Response('Unauthenticated', { status: 401 }));
      if (url.pathname.startsWith('/api/search/')) {
        const row = { Code: 'ZMYS', Name: 'Zmyślony ETF Świat', previousClose: 120, previousCloseDate: day(1) };
        return Promise.resolve(Response.json([
          { ...row, Exchange: 'XETRA', Currency: 'EUR' },
          { ...row, Exchange: 'HK', Currency: 'HKD' },
        ]));
      }
      return Promise.resolve(Response.json([{ date: day(5), close: 110 }, { date: day(1), close: 120 }]));
    };
  });
  return () => app.evaluate(() => (globalThis as Record<string, unknown>)['asked'] as string[]);
}

async function addFund(page: Page): Promise<void> {
  await goTo(page, 'Majątek');
  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Rodzaj').selectOption('ETF');
  await dialog.getByLabel('Nazwa', { exact: true }).fill('ETF na emeryturę');
  await dialog.getByLabel('Liczba sztuk').fill('10');
  await dialog.getByLabel('Zapłacona kwota w PLN').fill('4000');
  await dialog.getByLabel('Data zakupu').fill('2026-01-10');
}

async function connect(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(SEARCH).fill('zmyślony');
  await dialog.getByRole('button', { name: 'Szukaj' }).click();
  // A listing in Hong Kong dollars is left out, because the app has no exchange rate for it.
  await expect(dialog.getByRole('button', { name: /Zmyślony ETF Świat/ })).toHaveCount(1);
  await dialog.getByRole('button', { name: /ZMYS\.XETRA/ }).click();
  await expect(dialog.getByLabel('Waluta ręcznej ceny')).toHaveValue('EUR');
}

test('prices can be typed in without any account, or come from Yahoo', async ({ world }) => {
  const { app, page } = await world.start();
  const asked = await fakeInternet(app);
  await createWallet(page);
  await addFund(page);
  await expect(page.getByRole('dialog').getByText('Cenę wpisujecie ręcznie.')).toBeVisible();
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('net-worth')).toHaveText(amount('4 000 zł'));

  const fund = page.getByRole('button', { name: /ETF na emeryturę/ });
  await fund.click();
  await page.getByRole('button', { name: 'Dodaj wpis' }).click();
  await page.getByLabel('Cena za sztukę w PLN').fill('450');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await goTo(page, 'Majątek');
  await expect(page.getByTestId('net-worth')).toHaveText(amount('4 500 zł'));
  expect(await asked()).toEqual([]);

  await goTo(page, 'Ustawienia');
  await expect(page.getByLabel('Wpisuję ręcznie')).toBeChecked();
  await page.getByLabel('Yahoo Finance').click();
  await expect(page.getByLabel('Yahoo Finance')).toBeChecked();
  await addFund(page);
  await connect(page);
  await page.getByRole('button', { name: 'Zapisz' }).click();
  // The second fund is worth 10 units at 120 EUR and 4.25 PLN for a euro.
  await expect(page.getByTestId('net-worth')).toHaveText(amount('9 600 zł'));
  expect((await asked()).join(' ')).not.toMatch(/4000|2026-01-10|emerytur|eodhd/);

  // A single company works the same way, and its name does not have to be typed twice.
  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Rodzaj').selectOption('Akcje');
  await dialog.getByLabel(SEARCH).fill('zmyślona spółka');
  await dialog.getByRole('button', { name: 'Szukaj' }).click();
  await dialog.getByRole('button', { name: /ZMS\.WAR/ }).click();
  await expect(dialog.getByLabel('Nazwa', { exact: true })).toHaveValue('Zmyślona Spółka S.A.');
  await expect(dialog.getByLabel('Waluta ręcznej ceny')).toHaveValue('PLN');
  await dialog.getByLabel('Liczba sztuk').fill('5');
  await dialog.getByLabel('Zapłacona kwota w PLN').fill('500');
  await dialog.getByLabel('Data zakupu').fill('2026-01-10');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  // Another 5 shares at 120 PLN.
  await expect(page.getByTestId('net-worth')).toHaveText(amount('10 200 zł'));
});

test('foreign accounts and metals are converted to zlotys, and other things keep a typed value', async ({ world }) => {
  const { app, page } = await world.start();
  const asked = await fakeInternet(app);
  await createWallet(page);
  const dialog = page.getByRole('dialog');
  const netWorth = page.getByTestId('net-worth');
  const add = async (kind: string, name: string, fields: Record<string, string>) => {
    await goTo(page, 'Majątek');
    await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
    await dialog.getByLabel('Rodzaj').selectOption({ label: kind });
    await dialog.getByLabel('Nazwa', { exact: true }).fill(name);
    for (const [label, value] of Object.entries(fields)) await dialog.getByLabel(label, { exact: true }).fill(value);
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toBeHidden();
  };

  await add('Konto walutowe', 'Konto na wyjazdy', { Bank: 'Revolut', 'Saldo w EUR': '1000' });
  await expect(netWorth).toHaveText(amount('4 250 zł'));
  const account = page.getByRole('button', { name: /^Konto na wyjazdy/ });
  await expect(account).toContainText(amount('Konto walutowe · Revolut · 1 000,00 EUR · kurs NBP 4,25'));
  await account.click();
  await page.getByRole('button', { name: 'Dodaj wpis' }).click();
  await dialog.getByLabel('Co się stało').selectOption('Wpłata');
  await expect(dialog.getByLabel('Wpłacona kwota w EUR')).toBeVisible();
  await dialog.getByLabel('Co się stało').selectOption('Nowe saldo');
  await dialog.getByLabel('Saldo w EUR').fill('1100');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('table')).toContainText(amount('1 100,00 EUR'));

  await add('Lokata', 'Lokata', { 'Kwota lokaty w PLN': '5000' });
  await add('Inne: zegarek, sztuka, kolekcja', 'Zegarek', { 'Wartość w PLN': '2000' });
  await expect(netWorth).toHaveText(amount('11 675 zł'));

  // Nobody gives a price of silver until the family chooses a source.
  await add('Srebro', 'Srebrne monety', { 'Gramy czystego srebra': '1000', 'Zapłacona kwota w PLN': '3000', 'Data zakupu': '2026-01-10' });
  await expect(netWorth).toHaveText(amount('14 675 zł'));
  expect((await asked()).every((url) => url.includes('api.nbp.pl'))).toBe(true);
  await goTo(page, 'Ustawienia');
  await page.getByLabel('Yahoo Finance').click();
  await goTo(page, 'Majątek');
  // The fake source says 120 for an ounce, in euro: 1000 / 31.1034768 * 120 * 4.25.
  await expect(netWorth).toHaveText(amount('28 072 zł'));
  await expect(page.getByRole('button', { name: /^Srebrne monety/ })).toContainText('cena z giełdy');

  const share = (group: string) => page.getByTestId(`share-${group}`);
  await expect(share('account')).toContainText('Konta i lokaty');
  await expect(share('account')).toContainText(amount('Lokaty5 000 zł'));
  await expect(share('account')).toContainText(amount('Konta walutowe4 675 zł'));
  await expect(share('metal')).toContainText('Srebrne monety');
  await expect(share('other')).toContainText('Zegarek');
  const addresses = (await asked()).join(' ');
  expect(addresses).toContain('SI%3DF');
  expect(addresses).not.toMatch(/Revolut|wyjazdy|monety/);
});

test('EODHD prices stay on the computer with the key', async ({ world }) => {
  const { app, page } = await world.start();
  const asked = await fakeInternet(app);
  await createWallet(page);

  await goTo(page, 'Ustawienia');
  await page.getByRole('radio', { name: /EODHD/ }).click();
  await page.getByRole('dialog').getByLabel('Klucz').fill('zły-klucz');
  await page.getByRole('button', { name: 'Zapisz klucz' }).click();
  await addFund(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(SEARCH).fill('zmyślony');
  await dialog.getByLabel(SEARCH).press('Enter');
  await expect(dialog.getByText('EODHD nie przyjmuje Waszego klucza')).toBeVisible();
  await dialog.getByRole('button', { name: 'Anuluj' }).click();

  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Zmień klucz EODHD' }).click();
  await page.getByRole('dialog').getByLabel('Klucz').fill('dobry-klucz');
  await page.getByRole('button', { name: 'Zapisz klucz' }).click();
  await addFund(page);
  await connect(page);
  await page.getByRole('button', { name: 'Zapisz' }).click();

  // 10 units at 120 EUR and 4.25 PLN for a euro.
  await expect(page.getByTestId('net-worth')).toHaveText(amount('5 100 zł'));
  await expect(page.getByRole('button', { name: /ETF na emeryturę/ })).toContainText('cena z giełdy');
  const addresses = await asked();
  expect(addresses.filter((url) => url.includes('/api/eod/'))).toHaveLength(1);
  expect(addresses.join(' ')).not.toMatch(/4000|2026-01-10|emerytur/);
  await app.close();

  const again = await world.start();
  await fakeInternet(again.app);
  await unlockWallet(again.page);
  await expect(again.page.getByTestId('net-worth')).toHaveText(amount('5 100 zł'));

  // The other computer shares the asset, but neither the key nor the fetched price.
  const other = await world.start('laptop');
  const askedThere = await fakeInternet(other.app);
  await unlockWallet(other.page);
  await expect(other.page.getByTestId('net-worth')).toHaveText(amount('4 000 zł'));
  await expect(other.page.getByRole('button', { name: /ETF na emeryturę/ })).toContainText('cena zakupu');
  expect((await askedThere()).filter((url) => !url.includes('nbp.pl'))).toEqual([]);
});
