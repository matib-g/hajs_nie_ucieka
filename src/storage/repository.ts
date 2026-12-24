import { randomUUID } from 'node:crypto';
import { mkdir, open as openFile, readdir, readFile, realpath, rename, rm } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';
import type { EntityType, Household, Mutation } from '../core/model';
import { mutationSchema } from '../core/model';
import { ChangeLog, changeSchema, type Change, type Conflict } from './changes';
import {
  addRecoveryKey,
  createUnprotectedVault,
  createVault,
  isUnprotected,
  localName,
  open,
  PasswordSetError,
  protectVault,
  readRecoveryKey,
  recoverVault,
  seal,
  sealedSchema,
  unlockVault,
  vaultSchema,
  type Vault,
} from './crypto';

/**
 * Folder layout, safe to keep in Google Drive:
 *   vault.json                       data key, protected by the password and the recovery key,
 *                                    or stored openly if the household chose no password
 *   changes/<device>/<number>.json   encrypted changes, written once
 *   changes/<device>/moved.json      encrypted note that this computer now uses another folder
 * Each computer writes changes only to its own directory. vault.json is rewritten
 * only for a new password or recovery key, and always holds the same data key.
 */
const VAULT = 'vault.json';
const CHANGES = 'changes';
/** Never a path in the shared folder, so a local file cannot pass for a change. */
const LOCAL = 'local';
const MOVED = 'moved.json';
const FILE_NAME = /^\d{8}\.json$/;
/** Created when the chosen folder already holds something else. */
const NEW_FOLDER = 'Hajs nie ucieka';

const moveSchema = z.object({ at: z.iso.datetime(), to: z.enum(['drive', 'computer']), folder: z.string() });
export type Place = z.infer<typeof moveSchema>['to'];
/** A computer that left this folder and saves its changes somewhere else. */
export type Move = z.infer<typeof moveSchema> & { device: string };

export interface State {
  household: Household;
  conflicts: Conflict[];
  /** Files that could not be read. Everything else is still loaded. */
  unreadable: string[];
  moves: Move[];
}

export class DamagedVaultError extends Error {
  constructor() {
    super('vault.json is damaged');
    this.name = 'DamagedVaultError';
  }
}

export class SameFolderError extends Error {
  constructor() {
    super('The household is already in this folder');
    this.name = 'SameFolderError';
  }
}

export class OtherHouseholdError extends Error {
  constructor() {
    super('The folder holds another household');
    this.name = 'OtherHouseholdError';
  }
}

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

async function writeSynced(path: string, content: string | Uint8Array): Promise<void> {
  // 'wx' refuses to replace an existing file.
  const file = await openFile(path, 'wx');
  try {
    await file.writeFile(content);
    await file.sync();
  } finally {
    await file.close();
  }
}

/** On Windows an antivirus or Google Drive can hold a new file for a moment, and then it cannot be renamed. */
async function renameWhenFree(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (error) {
      const held = ['EPERM', 'EACCES', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '');
      if (process.platform !== 'win32' || !held || attempt === 6) throw error;
      await wait(attempt * 100);
    }
  }
}

/** Windows cannot resolve paths on some virtual disks, and Google Drive is one. A missing folder fails later, when it is read. */
const realPath = (path: string) => realpath(path).catch(() => resolve(path));

/** Goes through a temporary file, so other computers never sync a half-written change. */
export async function writeAtomically(directory: string, name: string, content: string | Uint8Array): Promise<void> {
  const temporary = join(directory, `.${name}.${randomUUID()}.tmp`);
  try {
    await writeSynced(temporary, content);
    await renameWhenFree(temporary, join(directory, name));
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

async function readVault(folder: string): Promise<Vault> {
  const text = await readFile(join(folder, VAULT), 'utf8');
  try {
    return vaultSchema.parse(JSON.parse(text));
  } catch {
    throw new DamagedVaultError();
  }
}

const toText = (vault: Vault) => JSON.stringify(vault, null, 2);

export async function hasRecoveryKey(folder: string): Promise<boolean> {
  const vault = await readVault(folder);
  return !isUnprotected(vault) && vault.recovery !== undefined;
}

export const isWithoutPassword = async (folder: string): Promise<boolean> => isUnprotected(await readVault(folder));

export async function hasVault(folder: string): Promise<boolean> {
  try {
    await readFile(join(folder, VAULT));
    return true;
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
}

/** True also for the folder itself. */
function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

/** Where the household goes when the user points at `chosen`, which may be the whole Google Drive. */
async function placeIn(chosen: string): Promise<string> {
  if (await hasVault(chosen)) return chosen;
  // A directory of changes without a vault is left by a move that was interrupted.
  const others = (await readdir(chosen)).filter((name) => !name.startsWith('.') && name !== 'desktop.ini' && name !== CHANGES);
  if (others.length === 0) return chosen;
  const folder = join(chosen, NEW_FOLDER);
  await mkdir(folder, { recursive: true });
  return realPath(folder);
}

export class Repository {
  private readonly log = new ChangeLog();
  private readonly loaded = new Set<string>();
  private unreadable: string[] = [];
  private moves: Move[] = [];
  /** Saves and reloads run one after another. */
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private readonly folder: string,
    private readonly device: string,
    private readonly key: Buffer,
  ) {}

  /** Without a password there is nothing to recover, so there is no recovery key either. */
  static async create(folder: string, device: string, password: string): Promise<{ repository: Repository; recoveryKey: string }>;
  static async create(folder: string, device: string, password: string | null): Promise<{ repository: Repository; recoveryKey: string | null }>;
  static async create(folder: string, device: string, password: string | null) {
    const { vault, key, recoveryKey } = password === null ? { ...createUnprotectedVault(), recoveryKey: null } : await createVault(password);
    await writeSynced(join(folder, VAULT), toText(vault));
    return { repository: new Repository(folder, device, key), recoveryKey };
  }

  static async unlock(folder: string, device: string, password: string | null): Promise<Repository> {
    const repository = new Repository(folder, device, await unlockVault(await readVault(folder), password));
    await repository.reload();
    return repository;
  }

  /** Opens the household with the recovery key and replaces the forgotten password. */
  static async recover(folder: string, device: string, recoveryKey: string, password: string): Promise<Repository> {
    const { vault, key } = await recoverVault(await readVault(folder), recoveryKey, password);
    await writeAtomically(folder, VAULT, toText(vault));
    const repository = new Repository(folder, device, key);
    await repository.reload();
    return repository;
  }

  /** The key that is already on paper, or null when the wallet comes from a version that did not keep it. */
  async recoveryKey(): Promise<string | null> {
    return readRecoveryKey(await readVault(this.folder), this.key);
  }

  /** Asks for the password, because the key on paper stops working. */
  newRecoveryKey(password: string): Promise<string> {
    return this.enqueue(async () => {
      const current = await readVault(this.folder);
      if (isUnprotected(current)) throw new Error('A wallet without a password has no recovery key');
      const { vault, recoveryKey } = addRecoveryKey(current, await unlockVault(current, password));
      await writeAtomically(this.folder, VAULT, toText(vault));
      return recoveryKey;
    });
  }

  /** Protects a wallet that had no password and returns its recovery key. */
  setPassword(password: string): Promise<string> {
    return this.enqueue(async () => {
      const current = await readVault(this.folder);
      if (!isUnprotected(current)) throw new PasswordSetError();
      const { vault, recoveryKey } = await protectVault(await unlockVault(current, null), password);
      await writeAtomically(this.folder, VAULT, toText(vault));
      return recoveryKey;
    });
  }

  /** Reads files that arrived since the last time and retries the unreadable ones. */
  reload(): Promise<State> {
    return this.enqueue(() => this.read());
  }

  /**
   * Copies the household to another folder and opens it there. If that folder
   * already holds the same household, changes from both places are joined.
   * This folder stays as it was, because other computers may still use it.
   */
  copyTo(chosen: string): Promise<{ repository: Repository; folder: string; joined: boolean }> {
    return this.enqueue(async () => {
      const source = await realPath(this.folder);
      const target = await realPath(chosen);
      if (isInside(source, target)) throw new SameFolderError();
      const folder = await placeIn(target);
      if (folder === source) throw new SameFolderError();

      await this.read();
      await readVault(source);
      const vault = await readFile(join(source, VAULT), 'utf8');
      const joined = await hasVault(folder);
      const copy = new Repository(folder, this.device, this.key);
      await copy.read();
      const existing = new Set(await copy.files());
      // The same data key means the same household, even if its password has changed since.
      const same = copy.loaded.size > 0 || (joined ? (await readFile(join(folder, VAULT), 'utf8')) === vault : existing.size === 0);
      if (!same) throw new OtherHouseholdError();

      // Byte for byte, so that entries saved by a newer version of the app survive.
      for (const path of await this.files()) {
        if (existing.has(path)) continue;
        const [device, name] = path.split('/') as [string, string];
        const directory = join(folder, CHANGES, device);
        await mkdir(directory, { recursive: true });
        await writeAtomically(directory, name, await readFile(join(source, CHANGES, device, name)));
      }
      await copy.read();
      // This computer may have used the same file number in both folders.
      await copy.append(this.log.missingFrom(copy.log));
      await rm(copy.ownMove(), { force: true });
      // Last, so that an interrupted copy never looks like a complete household.
      if (!joined) await writeAtomically(folder, VAULT, vault);

      const repository = new Repository(folder, this.device, this.key);
      await repository.read();
      await readVault(folder);
      if (this.log.missingFrom(repository.log).length > 0) throw new Error('The copy is incomplete');
      return { repository, folder, joined };
    });
  }

  /** Tells the computers that still use this folder that this one has left. */
  markMoved(to: Place, folder: string): Promise<void> {
    return this.enqueue(async () => {
      const move: z.infer<typeof moveSchema> = { at: new Date().toISOString(), to, folder: basename(folder) };
      const directory = join(this.folder, CHANGES, this.device);
      await mkdir(directory, { recursive: true });
      const sealed = seal(this.key, Buffer.from(JSON.stringify(move)), `${this.device}/${MOVED}`);
      await writeAtomically(directory, MOVED, JSON.stringify(sealed));
    });
  }

  /** This computer keeps using the folder it had left. */
  stay(): Promise<State> {
    return this.enqueue(async () => {
      await rm(this.ownMove(), { force: true });
      return this.read();
    });
  }

  save(mutations: Mutation[]): Promise<State> {
    return this.enqueue(async () => {
      const checked = mutations.map((mutation) => mutationSchema.parse(mutation) as Mutation);
      await this.append(
        checked.map((mutation) => this.change(mutation, this.log.heads(mutation.type, mutation.id))),
      );
      return this.state();
    });
  }

  /** Keeps one version and marks all the others as replaced. */
  resolve(type: EntityType, id: string, changeId: string): Promise<State> {
    return this.enqueue(async () => {
      const heads = this.log.heads(type, id);
      const chosen = heads.find((head) => head.changeId === changeId);
      if (chosen) await this.append([this.change(chosen.mutation, heads)]);
      return this.state();
    });
  }

  state(): State {
    return { ...this.log.state(), unreadable: this.unreadable, moves: this.moves };
  }

  private async read(): Promise<State> {
    this.unreadable = [];
    this.moves = [];
    for (const path of await this.files()) {
      if (this.loaded.has(path)) continue;
      const changes = await this.decrypt(path, changeSchema.array());
      if (!changes) continue;
      changes.forEach((change) => this.log.add(change as Change));
      this.loaded.add(path);
    }
    for (const device of await this.list(CHANGES)) {
      if (!(await this.list(join(CHANGES, device))).includes(MOVED)) continue;
      const move = await this.decrypt(`${device}/${MOVED}`, moveSchema);
      if (move) this.moves.push({ ...move, device });
    }
    return this.state();
  }

  /** Paths of change files, as `<device>/<number>.json`. */
  private async files(): Promise<string[]> {
    const paths: string[] = [];
    for (const device of await this.list(CHANGES)) {
      const names = await this.list(join(CHANGES, device));
      // Google Drive may add its own files and "copy (1)" duplicates.
      paths.push(...names.filter((name) => FILE_NAME.test(name)).map((name) => `${device}/${name}`));
    }
    return paths;
  }

  /** Null, and an entry in `unreadable`, when the file is damaged or not there yet. */
  private async decrypt<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
    try {
      const sealed = sealedSchema.parse(JSON.parse(await readFile(join(this.folder, CHANGES, path), 'utf8')));
      return schema.parse(JSON.parse(open(this.key, sealed, path).toString('utf8')));
    } catch {
      this.unreadable.push(path);
      return null;
    }
  }

  private ownMove(): string {
    return join(this.folder, CHANGES, this.device, MOVED);
  }

  /** Names files that this computer keeps for the household outside the shared folder. */
  get localName(): string {
    return localName(this.key);
  }

  sealLocal(text: string): string {
    return JSON.stringify(seal(this.key, Buffer.from(text), LOCAL));
  }

  openLocal(text: string): string {
    return open(this.key, sealedSchema.parse(JSON.parse(text)), LOCAL).toString('utf8');
  }

  private change(mutation: Mutation, replaces: Change[]): Change {
    return {
      changeId: randomUUID(),
      parents: replaces.map((head) => head.changeId),
      at: new Date().toISOString(),
      device: this.device,
      mutation,
    };
  }

  private async append(changes: Change[]): Promise<void> {
    if (changes.length === 0) return;
    const directory = join(this.folder, CHANGES, this.device);
    await mkdir(directory, { recursive: true });
    const used = (await readdir(directory)).filter((name) => FILE_NAME.test(name)).sort();
    const next = used.length === 0 ? 1 : Number(used.at(-1)!.slice(0, 8)) + 1;
    const name = `${String(next).padStart(8, '0')}.json`;
    const path = `${this.device}/${name}`;
    await writeAtomically(directory, name, JSON.stringify(seal(this.key, Buffer.from(JSON.stringify(changes)), path)));
    changes.forEach((change) => this.log.add(change));
    this.loaded.add(path);
  }

  private async list(path: string): Promise<string[]> {
    try {
      const entries = await readdir(join(this.folder, path));
      return entries.filter((name) => !name.startsWith('.')).sort();
    } catch (error) {
      if (isMissing(error) || (error as NodeJS.ErrnoException).code === 'ENOTDIR') return [];
      throw error;
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
