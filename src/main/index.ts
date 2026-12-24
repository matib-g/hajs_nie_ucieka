import { app, BrowserWindow, dialog, ipcMain, Menu, net, session, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { MARKET_SOURCES } from '../core/market';
import { ENTITY_TYPES, mutationSchema, type EntityType, type Mutation, type Quote } from '../core/model';
import { nbpUrl, neededSymbols, parseNbp, quotesToSave } from '../core/nbp';
import { MIN_PASSWORD_LENGTH, type ErrorCode, type Info, type Reply } from '../shared';
import { PasswordSetError, WrongPasswordError, WrongRecoveryKeyError } from '../storage/crypto';
import { DamagedVaultError, hasRecoveryKey, hasVault, isWithoutPassword, Repository, type State } from '../storage/repository';
import { loadConfig, saveConfig, type Config } from './config';
import { MarketError, MarketPrices } from './market';

const directory = fileURLToPath(new URL('.', import.meta.url));
const configPath = () => join(app.getPath('userData'), 'household.json');

let window: BrowserWindow | null = null;
let config: Config;
let repository: Repository | null = null;
let market: MarketPrices;

class LockedError extends Error {}
class NetworkError extends Error {}

function errorCode(error: unknown): ErrorCode {
  if (error instanceof WrongPasswordError) return 'wrong-password';
  if (error instanceof PasswordSetError) return 'password-set';
  if (error instanceof WrongRecoveryKeyError) return 'wrong-recovery-key';
  if (error instanceof DamagedVaultError) return 'damaged-vault';
  if (error instanceof LockedError) return 'locked';
  if (error instanceof NetworkError) return 'network';
  if (error instanceof MarketError) return error.code;
  if (typeof (error as NodeJS.ErrnoException)?.code === 'string') return 'folder';
  return 'unknown';
}

async function reply<T>(task: () => Promise<T>): Promise<Reply<T>> {
  try {
    return { ok: true, value: await task() };
  } catch (error) {
    const code = errorCode(error);
    // The name is enough to debug; messages could contain household data.
    if (code === 'unknown') console.error(error instanceof Error ? error.name : 'Unknown error');
    return { ok: false, error: code };
  }
}

function unlocked(): Repository {
  if (!repository) throw new LockedError();
  return repository;
}

async function info(): Promise<Info> {
  const { folder, device } = config;
  const check = (test: (path: string) => Promise<boolean>) => (folder === null ? false : test(folder).catch(() => false));
  return {
    folder,
    device,
    hasVault: await check(hasVault),
    hasRecoveryKey: await check(hasRecoveryKey),
    withoutPassword: await check(isWithoutPassword),
  };
}

async function chooseFolder(): Promise<Info> {
  const options = {
    title: 'Wybierz folder na dane',
    buttonLabel: 'Wybierz',
    properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[],
  };
  const result = await (window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options));
  const folder = result.filePaths[0];
  if (!result.canceled && folder) {
    config = { ...config, folder };
    repository = null;
    await saveConfig(configPath(), config);
  }
  return info();
}

function dataFolder(): string {
  if (!config.folder) throw new LockedError();
  return config.folder;
}

async function create(password: string | null): Promise<{ state: State; recoveryKey: string | null }> {
  const created = await Repository.create(dataFolder(), config.device, password);
  repository = created.repository;
  return { state: repository.state(), recoveryKey: created.recoveryKey };
}

async function unlock(password: string | null): Promise<State> {
  repository = await Repository.unlock(dataFolder(), config.device, password);
  return repository.state();
}

async function recover(recoveryKey: string, password: string): Promise<State> {
  repository = await Repository.recover(dataFolder(), config.device, recoveryKey, password);
  return repository.state();
}

async function fetchQuotes(symbol: Quote['symbol']): Promise<Quote[]> {
  try {
    const response = await net.fetch(nbpUrl(symbol), {
      credentials: 'omit',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(String(response.status));
    return parseNbp(symbol, await response.json());
  } catch {
    throw new NetworkError();
  }
}

async function refreshQuotes(): Promise<State> {
  const repo = unlocked();
  const { asset, quote } = repo.state().household;
  const results = await Promise.allSettled(neededSymbols(asset).map(fetchQuotes));
  const fetched = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  const mutations = quotesToSave(fetched, quote).map((data): Mutation => ({ type: 'quote', id: data.id, data }));
  const state = await repo.save(mutations);
  if (results.some((result) => result.status === 'rejected')) throw new NetworkError();
  return state;
}

const password = z.string().min(1).max(1000);
const newPassword = password.min(MIN_PASSWORD_LENGTH);
const marketKey = z.string().trim().min(1).max(200).nullable();
const entityType = z.enum(ENTITY_TYPES as [EntityType, ...EntityType[]]);

function handle(channel: string, listener: (...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
    if (!window || event.senderFrame !== window.webContents.mainFrame) throw new Error('Unexpected sender');
    return listener(...args);
  });
}

function registerHandlers(): void {
  handle('info', info);
  handle('chooseFolder', chooseFolder);
  handle('create', (value) => reply(async () => create(newPassword.nullable().parse(value))));
  handle('unlock', (value) => reply(async () => unlock(password.nullable().parse(value))));
  handle('recover', (key, value) => reply(async () => recover(z.string().max(200).parse(key), newPassword.parse(value))));
  handle('recoveryKey', () => reply(async () => unlocked().recoveryKey()));
  handle('newRecoveryKey', (value) => reply(async () => unlocked().newRecoveryKey(password.parse(value))));
  handle('setPassword', (value) => reply(async () => unlocked().setPassword(newPassword.parse(value))));
  handle('lock', () => {
    repository = null;
  });
  handle('reload', () => reply(async () => unlocked().reload()));
  handle('save', (value) =>
    reply(async () => unlocked().save(mutationSchema.array().max(5000).parse(value) as Mutation[])),
  );
  handle('resolve', (type, id, changeId) =>
    reply(async () => unlocked().resolve(entityType.parse(type), z.string().parse(id), z.string().parse(changeId))),
  );
  handle('refreshQuotes', () => reply(refreshQuotes));
  handle('market', () => reply(async () => market.state(unlocked())));
  handle('chooseMarket', (source, key) =>
    reply(async () => market.choose(unlocked(), z.enum(MARKET_SOURCES).parse(source), marketKey.parse(key))),
  );
  handle('searchListings', (text) => reply(async () => market.search(unlocked(), z.string().trim().min(1).max(100).parse(text))));
  handle('refreshMarket', () => reply(async () => market.refresh(unlocked())));
}

function buildMenu(): void {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac
        ? [
            {
              label: app.name,
              submenu: [
                { role: 'about' as const, label: 'O aplikacji' },
                { type: 'separator' as const },
                { role: 'hide' as const, label: 'Ukryj' },
                { role: 'quit' as const, label: 'Zakończ' },
              ],
            },
          ]
        : []),
      {
        label: 'Edycja',
        submenu: [
          { role: 'undo', label: 'Cofnij' },
          { role: 'redo', label: 'Ponów' },
          { type: 'separator' },
          { role: 'cut', label: 'Wytnij' },
          { role: 'copy', label: 'Kopiuj' },
          { role: 'paste', label: 'Wklej' },
          { role: 'selectAll', label: 'Zaznacz wszystko' },
        ],
      },
      {
        label: 'Widok',
        submenu: [
          { role: 'resetZoom', label: 'Normalny rozmiar' },
          { role: 'zoomIn', label: 'Powiększ' },
          { role: 'zoomOut', label: 'Pomniejsz' },
          { role: 'togglefullscreen', label: 'Pełny ekran' },
        ],
      },
    ]),
  );
}

async function createWindow(): Promise<void> {
  window = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 480,
    minHeight: 560,
    title: 'Hajs nie ucieka',
    backgroundColor: '#f4f8f5',
    webPreferences: {
      preload: join(directory, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  window.on('closed', () => {
    window = null;
  });
  // The app is a single local page. It never opens or navigates to anything else.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];
  await (devUrl ? window.loadURL(devUrl) : window.loadFile(join(directory, '../renderer/index.html')));
}

// Date fields follow the browser locale, not the page language.
app.commandLine.appendSwitch('lang', 'pl');

// Two copies on one computer would write to the same change directory.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => {
    repository = null;
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (!window && app.isReady()) void createWindow();
  });
  void app.whenReady().then(async () => {
    // Chromium would download dictionaries from the internet.
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setSpellCheckerLanguages([]);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    config = await loadConfig(configPath());
    market = new MarketPrices(app.getPath('userData'));
    buildMenu();
    registerHandlers();
    await createWindow();
  });
}
