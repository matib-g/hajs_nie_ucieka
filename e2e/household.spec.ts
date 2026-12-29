import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { AUTHOR_PAGE } from '../src/shared';
import { amount, createWallet, goTo, PASSWORD, pickFolder, test, unlockWallet } from './app';

const inDays = (days: number) => {
  const date = new Date(Date.now() + days * 86_400_000);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
};

test('the name in the footer opens the profile of the author in the browser, and nothing else opens', async ({ world }) => {
  const { app, page } = await world.start();
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    Object.assign(globalThis, { opened });
    shell.openExternal = (url) => Promise.resolve(void opened.push(url));
  });
  await page.evaluate(() => void window.open('https://example.com/'));
  await page.getByRole('link', { name: 'Mateusz Nowicki-Gorol' }).click();
  const opened = () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
  await expect.poll(opened).toEqual([AUTHOR_PAGE]);
  expect(app.windows()).toHaveLength(1);
});

test('a family adds an asset, a loan and expenses, and sees them after a restart', async ({ world }) => {
  const { app, page } = await world.start();
  await createWallet(page);
  await expect(page.getByText('Stworzył Mateusz Nowicki-Gorol')).toBeVisible();

  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  await page.getByLabel('Nazwa').fill('Konto wspólne');
  await page.getByLabel('Saldo w PLN').fill('500 000');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('net-worth')).toHaveText(amount('500 000 zł'));

  await goTo(page, 'Zobowiązania');
  await page.getByRole('button', { name: 'Dodaj zobowiązanie' }).click();
  await page.getByLabel('Nazwa').fill('Hipoteka');
  await page.getByLabel('Kwota do spłaty').fill('400000');
  await page.getByLabel('Liczba rat').fill('300');
  await page.getByLabel('Data pierwszej raty').fill(inDays(20));
  await page.getByLabel('Oprocentowanie roczne, %').fill('7');
  await page.getByRole('button', { name: 'Zapisz' }).click();

  // The default plan overpays 500 PLN a month, as in the specification.
  await expect(page.getByTestId('saved-interest')).toHaveText(amount('156 930,42 zł'));
  await expect(page.getByText(/Meta bliżej o 7.lat i 8.miesięcy/)).toBeVisible();

  await goTo(page, 'Wydatki');
  const form = page.locator('form');
  await form.getByLabel('Nazwa').fill('Zakupy');
  await form.getByLabel('Kwota').fill('123,45');
  await form.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Zapisane. Grosik macha na pożegnanie.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zakupy, zapłacone' })).toHaveAttribute('aria-pressed', 'true');

  await form.getByLabel('Nazwa').fill('Czynsz');
  await form.getByLabel('Kwota').fill('980');
  await form.getByLabel('Data').fill(inDays(40));
  await form.getByLabel('Powtarzanie').selectOption('Co miesiąc');
  await form.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Zaplanowane. Grosik już odkłada.')).toBeVisible();
  const rent = page.getByRole('button', { name: 'Czynsz, zapłacone' });
  await expect(rent).toHaveAttribute('aria-pressed', 'false');
  await rent.click();
  await expect(rent).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Hipoteka, zapłacone' })).toBeVisible();

  await app.close();
  const again = await world.start();
  await unlockWallet(again.page, 'złe hasło');
  await expect(again.page.getByRole('alert')).toContainText('To hasło nie pasuje');
  await unlockWallet(again.page);
  await expect(again.page.getByRole('button', { name: /Konto wspólne/ })).toBeVisible();
  await expect(again.page.getByRole('button', { name: /Hipoteka/ })).toBeVisible();
});

test('an income gives the yearly tax', async ({ world }) => {
  const { page } = await world.start();
  await createWallet(page);
  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Dodaj osobę' }).click();
  await page.getByLabel('Imię').fill('Anna');
  await page.getByRole('button', { name: 'Zapisz' }).click();

  await goTo(page, 'Dochody');
  await page.getByRole('button', { name: 'Dodaj dochód' }).click();
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Wpisz nazwę.')).toBeVisible();
  await page.getByLabel('Nazwa').fill('Praca');
  await page.getByLabel('Kwota miesięcznie').fill('8200');
  await page.getByLabel('Od kiedy').fill('2026-01-01');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('group', { name: 'Rok podatkowy' }).getByRole('button', { name: '2026' }).click();
  await expect(page.getByTestId('tax-total')).toHaveText(amount('6 229 zł'));

  // The salary is above the minimum wage, so only the health contribution is due.
  await page.getByRole('button', { name: 'Dodaj dochód' }).click();
  await page.getByLabel('Nazwa').fill('Studio graficzne');
  await page.getByLabel('Rodzaj').selectOption({ label: 'Działalność gospodarcza' });
  await expect(page.getByText(/wystarczy sama zdrowotna/)).toBeVisible();
  await page.getByLabel('Składki ZUS').selectOption({ label: 'Tylko zdrowotna: etat albo ulga na start' });
  await page.getByLabel('Przychód miesięcznie').fill('20 000');
  await page.getByLabel('Koszty miesięcznie').fill('4000');
  await page.getByLabel('Forma opodatkowania').selectOption({ label: 'Ryczałt od przychodu' });
  await page.getByLabel('Od kiedy').fill('2026-01-01');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('tax-total')).toHaveText(amount('34 431 zł'));

  await page.getByRole('button', { name: /^Studio graficzne/ }).click();
  await expect(page.getByLabel('Koszty miesięcznie')).toHaveValue('4000');
  await page.getByLabel('Forma opodatkowania').selectOption({ label: 'Podatek liniowy, 19%' });
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('tax-total')).toHaveText(amount('40 921 zł'));
});

test('the demo forecasts a surplus and a shortfall that a smaller expense closes', async ({ world }) => {
  const { page } = await world.start();
  await page.getByRole('button', { name: 'Zobacz demo' }).click();
  await goTo(page, 'Wydatki');
  await expect(page.getByRole('heading', { name: /^Prognozowana nadwyżka/ })).toBeVisible();
  await expect(page.getByText('Co można z tym zrobić')).toBeVisible();

  // The demo plans a bathroom renovation four months from now.
  await page.getByRole('group', { name: 'Najbliższe miesiące' }).getByRole('button').nth(4).click();
  await expect(page.getByRole('heading', { name: /^Prognozowany niedobór/ })).toBeVisible();
  await expect(page.getByText(/Dołożyć .* z oszczędności/)).toBeVisible();
  await page.getByRole('button', { name: 'Zmień wydatek: Remont łazienki' }).click();
  await page.getByLabel('Kwota').last().fill('1000');
  await page.getByRole('dialog').getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('heading', { name: /^Prognozowana nadwyżka/ })).toBeVisible();

  await page.getByRole('button', { name: 'Otwórz kalkulator nadpłaty' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/ile odsetek oszczędzicie/);
});

test('the demo compares what one amount can turn into', async ({ world }) => {
  const { page } = await world.start();
  await page.getByRole('button', { name: 'Zobacz demo' }).click();
  await goTo(page, 'Symulacja');
  const lanes = page.getByTestId('lane');
  // Overpaying both loans, a fund on IKE and gold are compared first.
  await expect(lanes).toHaveCount(4);

  // Nothing on the screen tells the result before the finish line.
  const race = page.getByRole('region', { name: 'Wyścig' });
  const run = race.getByRole('button', { name: 'Puść wyścig' });
  const breakEven = page.getByTestId('break-even-ike');
  const hero = page.locator('.hero');
  for (const lane of await lanes.all()) await expect(lane).toHaveText(/\?$/);
  await expect(page.locator('.lane-gain, .lane-stake, .lane-runner .grosik, .lane-track[title]')).toHaveCount(0);
  await expect(hero).toContainText('okaże się na mecie');
  await expect(breakEven).toBeHidden();
  await expect(page.getByRole('table')).toBeHidden();
  await run.click();
  await expect(race.getByRole('heading')).toHaveText(/^Po \d+\s(roku|latach)$/);
  await expect(hero).toContainText('okaże się na mecie');
  await expect(breakEven).toHaveText(/%$/);
  await expect(race.getByRole('heading')).toHaveText(/^Na mecie po 10\slatach$/);
  await expect(hero).not.toContainText('?');
  await expect(page.getByRole('table')).toBeVisible();

  // The result stays known on the way back, and a new assumption needs a new race.
  await goTo(page, 'Wydatki');
  await goTo(page, 'Symulacja');
  await expect(breakEven).toBeVisible();
  await page.getByLabel('Wzrost ETF-u, % rocznie').fill('9');
  await expect(breakEven).toBeHidden();
  await expect(run).toBeEnabled();

  const options = page.getByRole('group', { name: 'Możliwości' });
  for (const name of ['Nadpłata: Kredyt hipoteczny', 'Nadpłata: Kredyt gotówkowy', 'ETF na IKE', 'Złoto']) {
    await options.getByRole('button', { name, exact: true }).click();
  }
  await expect(page.getByText('Zaznacz niżej choć jedną możliwość.')).toBeVisible();
  await options.getByRole('button', { name: 'Obligacje skarbowe' }).click();
  await expect(lanes).not.toContainText('zł');
  await run.click();
  await expect(lanes).toHaveText(new RegExp(`${amount('75 470 zł')}$`));
  await expect(race.getByRole('button', { name: 'Puść jeszcze raz' })).toBeEnabled();

  await page.getByLabel('Kwota w złotych').fill('100000');
  await page.getByLabel('Obligacje skarbowe, % rocznie').fill('dużo');
  await expect(page.getByText('Popraw założenia na dole strony, a policzę wynik.')).toBeVisible();
  await page.getByLabel('Obligacje skarbowe, % rocznie').fill('0');
  await run.click();
  await expect(lanes).toHaveText(new RegExp(`${amount('100 000 zł')}$`));

  // What was typed waits while another screen is open, and a surplus brings its own amount.
  await goTo(page, 'Wydatki');
  await goTo(page, 'Symulacja');
  await expect(page.getByLabel('Kwota w złotych')).toHaveValue(amount('100 000'));
  await goTo(page, 'Wydatki');
  const surplus = await page.getByTestId('forecast-balance').innerText();
  await page.getByRole('button', { name: 'Otwórz symulację z tą kwotą' }).click();
  const typed = await page.getByLabel('Kwota w złotych').inputValue();
  expect(Math.abs(Number(typed.replace(/\s/g, '')) - Number(surplus.replace(/\s|zł/g, '')))).toBeLessThanOrEqual(1);
});

test('Grosik speaks only after he comes back', async ({ world }) => {
  const { page } = await world.start();
  // Noon, because he sleeps at night and says so.
  await page.clock.setFixedTime(new Date(new Date().setHours(12, 0, 0, 0)));
  await createWallet(page);
  const bubble = page.locator('.speech');
  // An empty wallet starts with a hint.
  await expect(bubble).toContainText('Dodaj pierwsze aktywo');
  await page.getByRole('button', { name: 'Dodaj aktywo' }).click();
  await page.getByLabel('Nazwa', { exact: true }).fill('Konto');
  await page.getByLabel('Saldo w PLN').fill('5000');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('net-worth')).toHaveText(amount('5 000 zł'));
  await expect(bubble).toBeEmpty();

  const grosik = page.getByRole('button', { name: 'Zagadaj do Grosika' });
  await grosik.click();
  await expect(grosik).toHaveClass(/running/);
  await expect(bubble).toBeEmpty();
  // The header must not scroll after him, even when he gets the focus on the run.
  await grosik.evaluate((button) => {
    button.blur();
    button.focus();
  });
  expect(await page.locator('.hero').evaluate((hero) => hero.scrollLeft)).toBe(0);
  await expect(bubble).toHaveText('Spokojnie, nigdzie nie uciekam.');
  await expect(grosik).not.toHaveClass(/running/);
  await grosik.click({ force: true });
  await expect(bubble).toBeEmpty();
  await expect(bubble).toHaveText(/brakuje/);
});

test('a family saves for a goal, finishes it and opens it again', async ({ world }) => {
  const { app, page } = await world.start();
  await createWallet(page);
  await goTo(page, 'Cele');
  await page.getByRole('button', { name: 'Wakacje' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Ile potrzeba').fill('12 000');
  await dialog.getByLabel('Na kiedy').fill(inDays(-1));
  await dialog.getByLabel('Już odłożone').fill('2000');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Termin nie może być z przeszłości.')).toBeVisible();
  await dialog.getByLabel('Na kiedy').fill(inDays(20));
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();

  const card = page.getByTestId('goal');
  await expect(card).toContainText(amount('brakuje 10 000 zł'));
  await expect(card).toContainText(amount('potrzeba 10 000 zł miesięcznie'));
  // Nothing covers these savings yet, because no account was added.
  await expect(page.getByText(/Na cele zapisaliście o/)).toBeVisible();

  await page.getByRole('button', { name: 'Dołóż: Wakacje' }).click();
  await dialog.getByLabel('Co się stało').selectOption('Wypłata');
  await dialog.getByLabel('Kwota').fill('2000,01');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.getByText(/Na tym celu jest/)).toBeVisible();
  await dialog.getByLabel('Co się stało').selectOption('Wpłata');
  await dialog.getByLabel('Kwota').fill('10000');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(card).toContainText('Uzbierane!');

  await page.getByRole('button', { name: 'Wakacje', exact: true }).click();
  await page.getByRole('button', { name: 'Zakończ cel' }).click();
  await expect(page.getByText(/^Zakończony/)).toBeVisible();
  await app.close();

  const again = await world.start();
  await unlockWallet(again.page);
  await goTo(again.page, 'Cele');
  await expect(again.page.getByTestId('goal')).toHaveCount(0);
  await again.page.getByRole('button', { name: /Wakacje.*zakończony/ }).click();
  await again.page.getByRole('button', { name: 'Otwórz ponownie' }).click();
  await expect(again.page.getByTestId('goal-saved')).toHaveText(amount('12 000 zł'));
});

test('a goal follows an asset, which counts towards one goal only', async ({ world }) => {
  const { page } = await world.start();
  await page.getByRole('button', { name: 'Zobacz demo' }).click();
  await goTo(page, 'Cele');
  await expect(page.getByTestId('goal')).toHaveCount(3);
  await page.getByRole('button', { name: 'Dodaj cel' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Na co odkładacie').fill('Złota rezerwa');
  await dialog.getByLabel('Ile potrzeba').fill('50000');
  await dialog.getByRole('button', { name: 'Z wartości aktywów' }).click();
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.getByText('Wybierz co najmniej jedno aktywo.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^ETF na IKE Anny/ })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Złoto' }).click();
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('button', { name: 'Złota rezerwa' }).click();
  await expect(page.getByTestId('goal-saved')).toHaveText(amount('26 900 zł'));

  // The surplus on the expenses screen leads back to the goals.
  await goTo(page, 'Wydatki');
  await page.getByRole('button', { name: 'Otwórz cele' }).click();
  await expect(page.getByTestId('goal')).toHaveCount(4);
});

test('a limit warns about spending, changes from a chosen month and survives a restart', async ({ world }) => {
  const { app, page } = await world.start();
  await createWallet(page);
  await goTo(page, 'Wydatki');
  const card = page.getByRole('region', { name: 'Na co idzie' });
  const food = page.getByTestId('category-food');
  const dialog = page.getByRole('dialog');
  await card.getByRole('button', { name: 'Ustaw limity' }).click();
  await dialog.getByLabel('Jedzenie').fill('dużo');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.getByText('Wpisz kwotę, na przykład 1250,50.')).toBeVisible();
  await dialog.getByLabel('Jedzenie').fill('1 000');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(food).toContainText(amount('Zostało 1 000 zł.'));
  await expect(card).toContainText('Wszystkie całe.');

  const form = page.locator('form');
  const spend = async (value: string) => {
    await form.getByLabel('Nazwa').fill('Zakupy');
    await form.getByLabel('Kwota').fill(value);
    await form.getByRole('button', { name: 'Zapisz' }).click();
  };
  await spend('900');
  await expect(page.getByText(/Jedzenie, .*: zostało 100.zł/)).toBeVisible();
  await spend('100,50');
  await expect(food).toContainText(amount('Limit przekroczony o 0,50 zł.'));
  await expect(card).toContainText('Poza limitem: 1.');

  // A higher limit from the next month leaves this month as it was.
  await page.locator('.month[aria-pressed="true"] + .month').click();
  await expect(food).toContainText(amount('Zostało 1 000 zł.'));
  await card.getByRole('button', { name: 'Zmień limity' }).click();
  await dialog.getByLabel('Jedzenie').fill('1500');
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(food).toContainText(amount('Zostało 1 500 zł.'));
  await app.close();

  const again = await world.start();
  await unlockWallet(again.page);
  await goTo(again.page, 'Wydatki');
  await expect(again.page.getByTestId('category-food')).toContainText(amount('z 1 000 zł'));
});

test('a bank statement fills in the expenses once and can be undone', async ({ world }) => {
  const { page } = await world.start();
  await createWallet(page);
  await goTo(page, 'Wydatki');
  await page.getByRole('button', { name: 'Wczytaj z banku' }).click();

  const file = page.getByLabel('Plik z banku');
  await file.setInputFiles({ name: 'wyciag.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') });
  await expect(page.getByRole('alert')).toContainText('To jest PDF');

  const statement = {
    name: 'historia.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      ['#Data operacji;#Opis operacji;#Kwota;', `${inDays(0)};KWIACIARNIA;-45,50 PLN;`, `${inDays(0)};LIDL;-100,00 PLN;`, `${inDays(0)};PRZELEW WŁASNY;-500,00 PLN;`, `${inDays(0)};PENSJA;5 000,00 PLN;`].join('\n'),
    ),
  };
  await file.setInputFiles(statement);
  await expect(page.getByTestId('import-total')).toHaveText(amount('146 zł'));
  await page.getByLabel('Kategoria: Kwiaciarnia').selectOption('Dom');
  await page.getByRole('button', { name: /^Dodaj: Przelew Własny/ }).click();
  await expect(page.getByTestId('import-total')).toHaveText(amount('646 zł'));
  await page.getByRole('button', { name: /^Dodaj: Przelew Własny/ }).click();
  await page.getByRole('button', { name: 'Dodaj 2 wydatki' }).click();
  await page.getByRole('button', { name: /^Zobacz:/ }).click();
  await expect(page.getByTestId('month-total')).toHaveText(amount('146 zł'));
  await expect(page.getByRole('button', { name: 'Kwiaciarnia, zapłacone' })).toHaveAttribute('aria-pressed', 'true');

  // The same file brings nothing new, and the chosen category is remembered for the next purchase.
  await page.getByRole('button', { name: 'Wczytaj z banku' }).click();
  await file.setInputFiles(statement);
  await expect(page.getByRole('button', { name: 'Dodaj 0 wydatków' })).toBeDisabled();
  await page.getByRole('button', { name: 'Inny plik' }).click();
  // Without column names the user points at the columns.
  await file.setInputFiles({ ...statement, buffer: Buffer.from(`${inDays(0)};KWIACIARNIA;12,00\n${inDays(0)};KINO;30,00`) });
  await expect(page.getByRole('heading', { name: 'Kolumny w pliku' })).toBeVisible();
  await page.getByRole('button', { name: 'Kwota z minusem' }).click();
  await expect(page.getByText('Nie widzę w tym pliku żadnego wydatku.')).toBeVisible();
  await page.getByRole('button', { name: 'Każda kwota w kolumnie' }).click();
  await expect(page.getByLabel('Kategoria: Kwiaciarnia')).toHaveValue('home');
  await page.getByRole('button', { name: 'Dodaj 2 wydatki' }).click();
  await page.getByRole('button', { name: 'Cofnij import' }).click();
  await expect(page.getByRole('heading', { name: 'Import cofnięty' })).toBeVisible();
  await goTo(page, 'Wydatki');
  await expect(page.getByTestId('month-total')).toHaveText(amount('146 zł'));
});

test('two computers share a folder and settle a conflict', async ({ world }) => {
  const mac = await world.start('mac');
  await createWallet(mac.page);
  const laptop = await world.start('laptop');
  await unlockWallet(laptop.page);

  // A form closes once its change is in the folder, so the other computer can read it.
  const save = async (page: typeof mac.page) => {
    await page.getByRole('button', { name: 'Zapisz' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  const addPerson = async (page: typeof mac.page, name: string) => {
    await goTo(page, 'Ustawienia');
    await page.getByRole('button', { name: 'Dodaj osobę' }).click();
    await page.getByLabel('Imię').fill(name);
    await save(page);
  };
  const sync = (page: typeof mac.page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

  await addPerson(mac.page, 'Anna');
  await addPerson(laptop.page, 'Piotr');
  await sync(mac.page);
  await sync(laptop.page);
  for (const { page } of [mac, laptop]) {
    await expect(page.getByRole('button', { name: 'Edytuj: Anna' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edytuj: Piotr' })).toBeVisible();
  }

  // Both open the same person before seeing the other's change.
  for (const { page } of [mac, laptop]) await page.getByRole('button', { name: 'Edytuj: Anna' }).click();
  await mac.page.getByLabel('Imię').fill('Ania');
  await laptop.page.getByLabel('Imię').fill('Hania');
  await Promise.all([save(mac.page), save(laptop.page)]);
  await sync(mac.page);
  await mac.page.getByRole('button', { name: 'Porównaj' }).click();
  await mac.page.locator('.notice', { hasText: 'nazwa: Ania' }).getByRole('button', { name: 'Zachowaj tę' }).click();
  await expect(mac.page.getByRole('button', { name: 'Porównaj' })).toBeHidden();
  await sync(laptop.page);
  for (const { page } of [mac, laptop]) {
    await expect(page.getByRole('button', { name: 'Edytuj: Ania' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Porównaj' })).toBeHidden();
  }
});

test('the first start explains the app once', async ({ world }) => {
  const { app, page } = await world.start('mac', { tutorial: 'keep' });
  const tutorial = page.getByRole('dialog');
  await expect(tutorial.getByRole('heading', { name: 'Cześć, jestem Grosik' })).toBeVisible();
  const next = tutorial.getByRole('button', { name: 'Dalej' });
  await expect(next).toBeFocused();
  await next.click();
  await expect(tutorial).toContainText('Aplikacja nigdzie nie wysyła Waszych danych.');
  await next.click();
  await expect(tutorial).toContainText('Po zalogowaniu wydrukujecie go zawsze');
  await tutorial.getByRole('button', { name: 'Wstecz' }).click();
  await expect(tutorial.getByRole('img', { name: 'Krok 2 z 4' })).toBeVisible();
  await next.click();
  await next.click();
  await tutorial.getByRole('button', { name: 'Zaczynamy' }).click();
  await expect(tutorial).toBeHidden();
  await app.close();

  const again = await world.start();
  await again.page.getByRole('button', { name: 'Zobacz demo' }).click();
  await goTo(again.page, 'Ustawienia');
  await again.page.getByRole('button', { name: 'Pokaż samouczek' }).click();
  await again.page.keyboard.press('Escape');
  await expect(again.page.getByRole('dialog')).toBeHidden();
});

test('Grosik guides through everything the family owns and waits when interrupted', async ({ world }) => {
  const { app, page } = await world.start();
  await createWallet(page, { guide: 'keep' });
  const guide = page.getByRole('region', { name: 'Przewodnik Grosika' });
  const dialog = page.getByRole('dialog');
  const tip = dialog.locator('.form-tip .bubble');
  const press = (name: string) => guide.getByRole('button', { name, exact: true }).click();
  const save = async () => {
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toBeHidden();
  };

  await press('Chodźmy');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ustawienia');
  await press('Dodaj osobę');
  await dialog.getByLabel('Imię').fill('Anna');
  await save();
  await expect(guide.getByRole('heading')).toHaveText('Mam! Anna jest już w portfelu');
  await press('Dalej');

  await expect(guide.getByRole('heading')).toHaveText('Ile macie na kontach?');
  await press('Konto osobiste');
  await expect(dialog.getByLabel('Rodzaj')).toBeHidden();
  await expect(dialog.getByLabel('Nazwa')).toBeFocused();
  await expect(tip).toContainText('Oszczędności i lokaty z tego samego banku dodacie osobno.');
  await dialog.getByLabel('Saldo w PLN').focus();
  await expect(tip).toContainText('Przepiszcie saldo tylko tego konta');
  await dialog.getByLabel('Nazwa').fill('Konto wspólne');
  await expect(tip).toContainText('Nazwijcie je po swojemu');
  await dialog.getByLabel('Saldo w PLN').fill('12 000');
  await save();
  await expect(guide.getByRole('heading')).toHaveText(amount('Mam! Konto wspólne: 12 000 zł'));
  await expect(page.getByTestId('net-worth')).toHaveText(amount('12 000 zł'));
  // A closed form without an entry changes nothing.
  await press('Lokata');
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
  await expect(guide.getByRole('heading')).toHaveText('Ile macie na kontach?');
  await press('Dalej');
  await press('Nie mamy, dalej');

  // Shares are worth what was paid for them until today's price is known.
  await press('Dodaj akcje');
  await dialog.getByLabel('Nazwa').fill('Zmyślona spółka');
  await dialog.getByLabel('Liczba sztuk').fill('10');
  await dialog.getByLabel('Zapłacona kwota w PLN').fill('1000');
  await save();
  await press('Wpisz dzisiejszą cenę');
  await dialog.getByLabel('Cena za sztukę w PLN').fill('150');
  await save();
  await expect(guide.getByRole('group', { name: 'Już wpisane' })).toContainText(amount('1 500 zł'));
  await expect(guide.getByRole('button', { name: 'Wpisz dzisiejszą cenę' })).toBeHidden();

  // The place in the guide survives a restart, and the reminder leads back to it.
  await press('Dokończę później');
  await expect(guide).toBeHidden();
  await app.close();
  const again = await world.start();
  await unlockWallet(again.page);
  const guideAgain = again.page.getByRole('region', { name: 'Przewodnik Grosika' });
  await expect(guideAgain).toBeHidden();
  await goTo(again.page, 'Cele');
  await goTo(again.page, 'Wróć do Grosika');
  await expect(guideAgain).toContainText('4 z 8: ETF-y i akcje');
  await expect(again.page.getByRole('heading', { name: 'Majątek netto' })).toBeVisible();

  const go = (name: string) => guideAgain.getByRole('button', { name, exact: true }).click();
  const form = again.page.getByRole('dialog');
  await go('Krok 6: Kredyty i leasingi');
  await go('Kredyt gotówkowy lub raty');
  await form.getByLabel('Nazwa').fill('Raty za pralkę');
  await form.getByLabel('Kwota do spłaty').fill('1200');
  await form.getByLabel('Liczba rat').fill('12');
  await form.getByLabel('Oprocentowanie roczne, %').fill('0');
  await form.getByRole('button', { name: 'Zapisz' }).click();
  await expect(guideAgain.getByRole('heading')).toHaveText(amount('Mam! Raty za pralkę: 1 200 zł do spłaty'));
  await go('Dalej');
  await go('Pomiń');
  await go('Dodaj stały wydatek');
  await form.getByLabel('Nazwa').fill('Czynsz');
  await form.getByLabel('Kwota').fill('980');
  await form.getByRole('button', { name: 'Zapisz' }).click();
  await expect(again.page.getByRole('button', { name: 'Zakończ: Czynsz' })).toBeVisible();
  await go('Dalej');
  await expect(guideAgain.getByRole('heading')).toHaveText(amount('Gotowe! Wasz majątek netto to 12 300 zł'));
  await expect(guideAgain.getByRole('button', { name: /^Dochody/ })).toHaveText('Dochody pominięte');
  await go('Kończymy');
  await expect(guideAgain).toBeHidden();
  await expect(again.page.getByRole('button', { name: 'Wróć do Grosika' })).toBeHidden();
});

test('IKE and IKZE entered with Grosik appear among the tax accounts, and their deposits lower the limit', async ({ world }) => {
  const { page } = await world.start();
  await createWallet(page, { guide: 'keep' });
  const guide = page.getByRole('region', { name: 'Przewodnik Grosika' });
  const dialog = page.getByRole('dialog');
  const press = (name: string) => guide.getByRole('button', { name, exact: true }).click();
  const save = async () => {
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toBeHidden();
  };

  await press('Chodźmy');
  await press('Dodaj osobę');
  await dialog.getByLabel('Imię').fill('Anna');
  await save();
  await press('Dalej');
  for (const [account, value] of [['IKE', '20 000'], ['IKZE', '7 000']] as const) {
    await press('Konto oszczędnościowe');
    await dialog.getByLabel('Nazwa').fill(`Moje ${account}`);
    await dialog.getByLabel('Konto', { exact: true }).selectOption(account);
    await dialog.getByLabel('Właściciel').selectOption('Anna');
    await dialog.getByLabel('Saldo w PLN').fill(value);
    await save();
  }

  // Leaving the question unanswered is what a family does that only types in balances.
  await goTo(page, 'IKE, IKZE, OKI');
  const accounts = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'Wasze konta' }) });
  await expect(accounts).toContainText(amount('27 000 zł'));
  await expect(accounts.getByRole('button', { name: /^Moje IKE / })).toContainText('IKE, Anna');
  await expect(accounts.getByRole('button', { name: /^Moje IKZE / })).toContainText(amount('7 000 zł'));

  // The limit counts deposits, so the app asks for them where they are missing.
  const deposits = page.locator('.card').filter({ has: page.getByRole('heading', { name: /^Wpłaty w/ }) });
  await deposits.getByRole('button', { name: 'Zapisz wpłatę: IKZE, Anna' }).click();
  await expect(dialog.getByLabel('Konto', { exact: true })).toHaveValue('IKZE');
  await dialog.getByLabel('Kwota').fill('3 000');
  await save();
  await expect(deposits).toContainText(amount('3 000 zł z '));
  await expect(deposits.getByRole('button', { name: 'Zapisz wpłatę: IKZE, Anna' })).toBeHidden();
  await expect(deposits.getByRole('button', { name: 'Zapisz wpłatę: IKE, Anna' })).toBeVisible();

  // Grosik asks the same right after the account is added.
  await press('Konto oszczędnościowe');
  await dialog.getByLabel('Nazwa').fill('Drugie IKE');
  await dialog.getByLabel('Konto', { exact: true }).selectOption('IKE');
  await dialog.getByLabel('Właściciel').selectOption('Anna');
  await dialog.getByLabel('Saldo w PLN').fill('1 000');
  await save();
  await press('Zapisz wpłatę na IKE');
  await dialog.getByLabel('Kwota').fill('500');
  await save();
  await expect(guide.getByRole('button', { name: 'Zapisz wpłatę na IKE' })).toBeHidden();
  await expect(guide.getByRole('heading')).toHaveText(amount('Mam! Drugie IKE: 1 000 zł'));
  await expect(accounts).toContainText(amount('28 000 zł'));

  await accounts.getByRole('button', { name: /^Moje IKE / }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Moje IKE');
});

test('a wallet from version 0.2.0 keeps its amounts, and the family says what each asset is', async ({ world }) => {
  await cp(join(import.meta.dirname, '../tests/fixtures/wallet-0.2.0'), world.folder, { recursive: true });
  const { app, page } = await world.start();
  await page.getByRole('button', { name: 'Wybierz folder' }).click();
  await page.getByRole('button', { name: 'Otwórz', exact: true }).click();
  const netWorth = page.getByTestId('net-worth');
  await expect(netWorth).toBeVisible();
  await expect(page.locator('.notice')).toHaveCount(0);

  await expect(page.getByText(/^2.pozycje czekają na wybór rodzaju/)).toBeVisible();
  await page.getByRole('button', { name: 'Wybierz rodzaje' }).click();
  const dialog = page.getByRole('dialog');
  // The names say enough to suggest an answer.
  await expect(dialog.getByLabel('Lokata na wakacje').getByRole('combobox').first()).toHaveValue('deposit');
  await expect(dialog.getByRole('group', { name: 'ETF na cały świat' }).getByRole('combobox')).toHaveValue('etf');
  await dialog.getByLabel('Bank').fill('Zmyślony Bank');
  // Prices from the internet may arrive at any time, so compare the account alone.
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('button', { name: 'Wybierz rodzaje' })).toBeHidden();
  const deposit = page.getByRole('button', { name: /^Lokata na wakacje/ });
  await expect(deposit).toContainText('Lokata · Zmyślony Bank');
  await expect(deposit).toContainText(amount('12 000 zł'));
  await app.close();

  const again = await world.start();
  await expect(again.page.getByRole('button', { name: /^Lokata na wakacje/ })).toContainText('Lokata · Zmyślony Bank');
});

test('a wallet without a password opens on its own until it gets one', async ({ world }) => {
  const { app, page } = await world.start();
  await page.getByRole('button', { name: 'Wybierz folder' }).click();
  await page.getByRole('button', { name: 'Bez hasła' }).click();
  await expect(page.getByText('Dane nie będą chronione:')).toBeVisible();
  await page.getByRole('button', { name: 'Utwórz portfel' }).click();
  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Dodaj osobę' }).click();
  await page.getByLabel('Imię').fill('Anna');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByRole('button', { name: 'Edytuj: Anna' })).toBeVisible();
  await app.close();

  const again = await world.start();
  await goTo(again.page, 'Ustawienia');
  await expect(again.page.getByRole('button', { name: 'Edytuj: Anna' })).toBeVisible();
  await expect(again.page.getByRole('button', { name: 'Wydrukuj klucz odzyskiwania' })).toBeHidden();
  await again.page.getByRole('button', { name: 'Przenieś portfel' }).click();
  await expect(again.page.getByText('Najlepiej najpierw ustalcie hasło')).toBeVisible();
  await again.page.getByRole('dialog').getByRole('button', { name: 'Zamknij' }).click();
  await again.page.getByRole('button', { name: 'Zamknij portfel' }).click();
  await again.page.getByRole('button', { name: 'Otwórz', exact: true }).click();

  await goTo(again.page, 'Ustawienia');
  await again.page.getByRole('button', { name: 'Ustal hasło' }).click();
  const dialog = again.page.getByRole('dialog');
  await dialog.getByLabel('Hasło', { exact: true }).fill(PASSWORD);
  await dialog.getByLabel('Powtórz hasło').fill('inne');
  await dialog.getByRole('button', { name: 'Ustal hasło' }).click();
  await expect(dialog.getByText('Hasła są różne.')).toBeVisible();
  await dialog.getByLabel('Powtórz hasło').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Ustal hasło' }).click();
  await expect(again.page.getByTestId('recovery-key')).toBeVisible();
  await again.page.getByRole('button', { name: 'Mam zapisany klucz' }).click();
  await again.page.getByRole('button', { name: 'Zablokuj' }).click();
  await unlockWallet(again.page);
  await goTo(again.page, 'Ustawienia');
  await expect(again.page.getByRole('button', { name: 'Edytuj: Anna' })).toBeVisible();
});

test('a wallet moves to another folder and back without losing entries', async ({ world }) => {
  const mac = await world.start('mac');
  await createWallet(mac.page);
  const laptop = await world.start('laptop');
  await unlockWallet(laptop.page);
  const addPerson = async (page: typeof mac.page, name: string) => {
    await goTo(page, 'Ustawienia');
    await page.getByRole('button', { name: 'Dodaj osobę' }).click();
    await page.getByLabel('Imię').fill(name);
    await page.getByRole('button', { name: 'Zapisz' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  const sync = (page: typeof mac.page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await addPerson(mac.page, 'Anna');

  const dialog = mac.page.getByRole('dialog');
  await mac.page.getByRole('button', { name: 'Przenieś portfel' }).click();
  await dialog.getByRole('button', { name: 'Na ten komputer' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Portfel już jest w tym folderze');
  const local = join(world.folder, '..', 'local');
  await mkdir(local);
  await pickFolder(mac.app, local);
  await dialog.getByRole('button', { name: 'Na ten komputer' }).click();
  await expect(dialog.getByRole('heading')).toHaveText('Portfel przeniesiony');
  await dialog.getByRole('button', { name: 'Gotowe' }).click();
  await addPerson(mac.page, 'Zosia');

  // The other computer learns about it and keeps working in the shared folder.
  await sync(laptop.page);
  const notice = laptop.page.locator('.notice', { hasText: 'przeniósł portfel na swój dysk' });
  await notice.getByRole('button', { name: 'Zostaję tutaj' }).click();
  await expect(notice).toBeHidden();
  await addPerson(laptop.page, 'Piotr');
  await expect(laptop.page.getByRole('button', { name: 'Edytuj: Zosia' })).toBeHidden();

  // The new folder is remembered after a restart.
  await mac.app.close();
  const again = await world.start('mac');
  await unlockWallet(again.page);
  await goTo(again.page, 'Ustawienia');
  await expect(again.page.getByRole('button', { name: 'Edytuj: Zosia' })).toBeVisible();
  await again.page.getByRole('button', { name: 'Przenieś portfel' }).click();
  await again.page.getByRole('button', { name: 'Na Dysk Google' }).click();
  await expect(again.page.getByText('połączyłem wpisy z obu miejsc')).toBeVisible();
  await again.page.getByRole('button', { name: 'Gotowe' }).click();
  await sync(laptop.page);
  for (const { page } of [again, laptop]) {
    for (const name of ['Anna', 'Piotr', 'Zosia']) await expect(page.getByRole('button', { name: `Edytuj: ${name}` })).toBeVisible();
    await expect(page.locator('.notice')).toHaveCount(0);
  }
});

test('the recovery key replaces a forgotten password', async ({ world }) => {
  const { page } = await world.start();
  const key = await createWallet(page);
  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Dodaj osobę' }).click();
  await page.getByLabel('Imię').fill('Anna');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('button', { name: 'Zablokuj' }).click();

  await page.getByRole('button', { name: 'Nie pamiętam hasła' }).click();
  await page.getByLabel('Klucz odzyskiwania').fill('za krótki');
  await page.getByLabel('Nowe hasło').fill('nowe wspólne hasło');
  await page.getByLabel('Powtórz hasło').fill('nowe wspólne hasło');
  const submit = page.getByRole('button', { name: 'Zmień hasło i otwórz' });
  await submit.click();
  await expect(page.getByText('Klucz ma 32 znaki')).toBeVisible();
  await page.getByLabel('Klucz odzyskiwania').fill(key.replaceAll('-', ' ').toLowerCase());
  await submit.click();
  await goTo(page, 'Ustawienia');
  await expect(page.getByRole('button', { name: 'Edytuj: Anna' })).toBeVisible();

  // The key on paper can be printed again without the password.
  await page.getByRole('button', { name: 'Wydrukuj klucz odzyskiwania' }).click();
  await expect(page.getByTestId('recovery-key')).toHaveText(key);
  await page.getByRole('button', { name: 'Gotowe' }).click();

  // A new key asks for the current password and is the only thing on paper.
  await page.getByRole('button', { name: 'Nowy klucz' }).click();
  await page.getByLabel('Obecne hasło').fill(PASSWORD);
  await page.getByRole('button', { name: 'Utwórz klucz' }).click();
  await expect(page.getByText('To hasło nie pasuje')).toBeVisible();
  await page.getByLabel('Obecne hasło').fill('nowe wspólne hasło');
  await page.getByRole('button', { name: 'Utwórz klucz' }).click();
  expect(await page.getByTestId('recovery-key').textContent()).not.toBe(key);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-sheet')).toBeVisible();
  await expect(page.locator('#root')).toBeHidden();
});

test('a wallet from an older version gets a key that can be printed', async ({ world }) => {
  const { page } = await world.start();
  const key = await createWallet(page);
  const path = join(world.folder, 'vault.json');
  const { recoveryCopy: _, ...old } = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify(old));

  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Wydrukuj klucz odzyskiwania' }).click();
  await expect(page.getByText('Ten portfel powstał w starszej wersji aplikacji')).toBeVisible();
  await page.getByLabel('Obecne hasło').fill(PASSWORD);
  await page.getByRole('button', { name: 'Utwórz klucz' }).click();
  await expect(page.getByTestId('recovery-key')).not.toHaveText(key);
  const next = (await page.getByTestId('recovery-key').textContent())!;
  await page.getByRole('button', { name: 'Mam zapisany klucz' }).click();
  await page.getByRole('button', { name: 'Wydrukuj klucz odzyskiwania' }).click();
  await expect(page.getByTestId('recovery-key')).toHaveText(next);
});

test('the demo opens every screen and writes nothing', async ({ world }) => {
  const { page } = await world.start();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.getByRole('button', { name: 'Zobacz demo' }).click();
  for (const name of [/^Mieszkanie/, /^ETF na IKE/, /^Lokata na remont/, /^Konto w euro/, /^Obligacje skarbowe/, /^Złoto/, /^Leasing/]) {
    await page.locator('.position').filter({ has: page.locator('.line-title', { hasText: name }) }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await goTo(page, 'Majątek');
  }
  for (const name of ['Zobowiązania', 'Wydatki', 'Cele', 'Symulacja', 'Dochody', 'IKE', 'Ustawienia']) {
    await goTo(page, name);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.locator('.notice').getByRole('button', { name: 'Wyjdź z demo' }).click();
  await expect(page.getByRole('button', { name: 'Wybierz folder' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the keyboard moves along the net worth chart', async ({ world }) => {
  const { page } = await world.start();
  await page.getByRole('button', { name: 'Zobacz demo' }).click();
  const chart = page.getByRole('slider').first();
  const last = (await chart.getAttribute('aria-valuemax'))!;
  await chart.focus();
  const scrolled = await page.evaluate(() => window.scrollY);
  for (const [key, position] of [['Home', '0'], ['ArrowLeft', '0'], ['ArrowRight', '1'], ['End', last], ['ArrowRight', last]] as const) {
    await page.keyboard.press(key);
    await expect(chart).toHaveAttribute('aria-valuenow', position);
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
});

test('children and other reliefs lower the yearly tax', async ({ world }) => {
  const { page } = await world.start();
  await createWallet(page);
  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Dodaj osobę' }).click();
  await page.getByLabel('Imię').fill('Anna');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await goTo(page, 'Dochody');
  await page.getByRole('button', { name: 'Dodaj dochód' }).click();
  await page.getByLabel('Nazwa').fill('Praca');
  await page.getByLabel('Kwota miesięcznie').fill('8200');
  await page.getByLabel('Od kiedy').fill('2026-01-01');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('group', { name: 'Rok podatkowy' }).getByRole('button', { name: '2026' }).click();
  await expect(page.getByTestId('tax-total')).toHaveText(amount('6 229 zł'));

  await page.getByRole('button', { name: 'Dodaj ulgę' }).click();
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Wybierz datę.')).toBeVisible();
  await page.getByLabel('Imię dziecka').fill('Zosia');
  await page.getByLabel('Data urodzenia').fill('2018-05-12');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('tax-total')).toHaveText(amount('5 117 zł'));
  await expect(page.getByTestId('relief-gain')).toContainText(amount('1 112 zł'));

  await page.getByRole('button', { name: 'Dodaj ulgę' }).click();
  await page.getByLabel('Ulga').selectOption({ label: 'Internet' });
  await page.getByLabel('Kwota w roku').fill('900');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByTestId('relief-gain')).toContainText(amount('odliczam 760 zł z 900 zł'));

  await page.getByRole('button', { name: /^Zosia/ }).click();
  await page.getByRole('button', { name: 'Usuń ulgę' }).click();
  await page.getByRole('button', { name: 'Na pewno usunąć?' }).click();
  await expect(page.getByRole('button', { name: /^Zosia/ })).toBeHidden();

  // The person cannot be removed while a relief belongs to them.
  await goTo(page, 'Ustawienia');
  await page.getByRole('button', { name: 'Edytuj: Anna' }).click();
  await expect(page.getByText(/nie można usunąć/)).toBeVisible();
});
