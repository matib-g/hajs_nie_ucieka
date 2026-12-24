import { expect, type ElectronApplication } from '@playwright/test';
import { amount, createWallet, goTo, test, unlockWallet } from './app';

/** Answers like EODHD and NBP with made-up prices, and returns the addresses the app asked for. */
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
      if (url.searchParams.get('api_token') !== 'dobry-klucz') return Promise.resolve(new Response('Unauthenticated', { status: 401 }));
      if (url.pathname.startsWith('/api/search/')) {
        const row = { Code: 'ZMYS', Name: 'Zmyślony ETF Świat', previousClose: 120, previousCloseDate: day(1) };
        return Promise.resolve(Response.json([
          { ...row, Exchange: 'XETRA', Currency: 'EUR' },
          { ...row, Exchange: 'ST', Currency: 'SEK' },
        ]));
      }
      return Promise.resolve(Response.json([{ date: day(5), close: 110 }, { date: day(0), close: 120 }]));
    };
  });
  return () => app.evaluate(() => (globalThis as Record<string, unknown>)['asked'] as string[]);
}

test('a fund gets its price from an exchange, only on the computer with the key', async ({ world }) => {
  const { app, page } = await world.start();
  const asked = await fakeInternet(app);
  await createWallet(page);

  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Dodaj klucz do notowań' }).click();
  await page.getByLabel('Klucz EODHD').fill('zły-klucz');
  await page.getByRole('button', { name: 'Zapisz klucz' }).click();

  await goTo(page, 'Majątek');
  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Rodzaj').selectOption('ETF-y i akcje');
  await dialog.getByLabel('Nazwa', { exact: true }).fill('ETF na emeryturę');
  await dialog.getByLabel('Nazwa, symbol lub ISIN').fill('zmyślony');
  await dialog.getByLabel('Nazwa, symbol lub ISIN').press('Enter');
  await expect(dialog.getByText('EODHD nie przyjmuje Waszego klucza')).toBeVisible();
  await dialog.getByRole('button', { name: 'Anuluj' }).click();

  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Zmień klucz do notowań' }).click();
  await page.getByLabel('Klucz EODHD').fill('dobry-klucz');
  await page.getByRole('button', { name: 'Zapisz klucz' }).click();
  await goTo(page, 'Majątek');
  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  await dialog.getByLabel('Rodzaj').selectOption('ETF-y i akcje');
  await dialog.getByLabel('Nazwa', { exact: true }).fill('ETF na emeryturę');
  await dialog.getByLabel('Nazwa, symbol lub ISIN').fill('zmyślony');
  await dialog.getByRole('button', { name: 'Szukaj' }).click();
  // The listing in Swedish crowns is left out, because NBP rates for it are not fetched.
  await expect(dialog.getByRole('button', { name: /Zmyślony ETF Świat/ })).toHaveCount(1);
  await dialog.getByRole('button', { name: /ZMYS\.XETRA/ }).click();
  await expect(dialog.getByLabel('Waluta ręcznej ceny')).toHaveValue('EUR');
  await dialog.getByLabel('Liczba jednostek').fill('10');
  await dialog.getByLabel('Zapłacona kwota w PLN').fill('4000');
  await dialog.getByLabel('Data zakupu').fill('2026-01-10');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();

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
  expect((await askedThere()).filter((url) => url.includes('eodhd'))).toEqual([]);
});
