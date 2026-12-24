import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test';

export const PASSWORD = 'zmyślone hasło 2026';

interface Computer {
  app: ElectronApplication;
  page: Page;
}

export interface World {
  folder: string;
  /** Starts the app as a separate computer with its own settings. Its first start skips the tutorial. */
  start(name?: string, options?: { tutorial: 'keep' }): Promise<Computer>;
}

export const test = base.extend<{ world: World }>({
  world: async ({}, use) => {
    const root = await mkdtemp(join(tmpdir(), 'hajs-e2e-'));
    const folder = join(root, 'shared');
    await mkdir(folder);
    const apps: ElectronApplication[] = [];
    const started = new Set<string>();
    await use({
      folder,
      async start(name = 'mac', options) {
        const args = [`--user-data-dir=${join(root, name)}`, '.'];
        // Chromium's sandbox needs privileges that CI containers do not have.
        if (process.platform === 'linux') args.unshift('--no-sandbox');
        // CI also runs the tests against the packaged app.
        const executablePath = process.env['HAJS_APP'];
        const app = await _electron.launch(executablePath ? { args, executablePath } : { args });
        apps.push(app);
        const page = await app.firstWindow();
        await pickFolder(app, folder);
        if (!started.has(name) && !options) await page.getByRole('button', { name: 'Pomiń' }).click();
        started.add(name);
        return { app, page };
      },
    });
    await Promise.all(apps.map((app) => app.close().catch(() => undefined)));
    // Windows frees the files of a closed app after a moment.
    await rm(root, { recursive: true, force: true, maxRetries: 10 });
  },
});

/** The native folder picker cannot be clicked by a test, so it answers with this folder. */
export const pickFolder = (app: ElectronApplication, folder: string) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [path] });
  }, folder);

/** Returns the recovery key shown for the new wallet. Declines the guide, unless told to keep it. */
export async function createWallet(page: Page, options?: { guide: 'keep' }): Promise<string> {
  await page.getByRole('button', { name: 'Wybierz folder' }).click();
  await page.getByLabel('Hasło', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Powtórz hasło').fill(PASSWORD);
  await page.getByRole('button', { name: 'Utwórz portfel' }).click();
  const recoveryKey = (await page.getByTestId('recovery-key').textContent())!;
  await page.getByRole('button', { name: 'Mam zapisany klucz' }).click();
  await expect(page.getByRole('heading', { name: 'Majątek netto' })).toBeVisible();
  if (!options) await page.getByRole('button', { name: 'Poradzę sobie' }).click();
  return recoveryKey;
}

export async function unlockWallet(page: Page, password = PASSWORD): Promise<void> {
  const choose = page.getByRole('button', { name: 'Wybierz folder' });
  const field = page.getByLabel('Hasło', { exact: true });
  await expect(choose.or(field)).toBeVisible();
  if (await choose.isVisible()) await choose.click();
  await field.fill(password);
  await page.getByRole('button', { name: 'Otwórz', exact: true }).click();
}

export const goTo = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name }).click();

/** Amounts use non-breaking spaces, which tests write as plain ones. */
export const amount = (text: string) => text.replaceAll(' ', '\u00a0');
