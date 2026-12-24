import { randomUUID } from 'node:crypto';
import { mkdir, open as openFile, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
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
 * Each computer writes changes only to its own directory. vault.json is rewritten
 * only for a new password or recovery key, and always holds the same data key.
 */
const VAULT = 'vault.json';
const CHANGES = 'changes';
/** Never a path in the shared folder, so a local file cannot pass for a change. */
const LOCAL = 'local';
const FILE_NAME = /^\d{8}\.json$/;

export interface State {
  household: Household;
  conflicts: Conflict[];
  /** Files that could not be read. Everything else is still loaded. */
  unreadable: string[];
}

export class DamagedVaultError extends Error {
  constructor() {
    super('vault.json is damaged');
    this.name = 'DamagedVaultError';
  }
}

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

async function writeSynced(path: string, content: string): Promise<void> {
  // 'wx' refuses to replace an existing file.
  const file = await openFile(path, 'wx');
  try {
    await file.writeFile(content);
    await file.sync();
  } finally {
    await file.close();
  }
}

/** Goes through a temporary file, so other computers never sync a half-written change. */
export async function writeAtomically(directory: string, name: string, content: string): Promise<void> {
  const temporary = join(directory, `.${name}.${randomUUID()}.tmp`);
  try {
    await writeSynced(temporary, content);
    await rename(temporary, join(directory, name));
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

export class Repository {
  private readonly log = new ChangeLog();
  private readonly loaded = new Set<string>();
  private unreadable: string[] = [];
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
    return this.enqueue(async () => {
      this.unreadable = [];
      for (const device of await this.list(CHANGES)) {
        for (const name of await this.list(join(CHANGES, device))) {
          // Google Drive may add its own files and "copy (1)" duplicates.
          if (!FILE_NAME.test(name)) continue;
          const path = `${device}/${name}`;
          if (this.loaded.has(path)) continue;
          try {
            const sealed = sealedSchema.parse(JSON.parse(await readFile(join(this.folder, CHANGES, device, name), 'utf8')));
            const changes = changeSchema.array().parse(JSON.parse(open(this.key, sealed, path).toString('utf8')));
            changes.forEach((change) => this.log.add(change as Change));
            this.loaded.add(path);
          } catch {
            this.unreadable.push(path);
          }
        }
      }
      return this.state();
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
    return { ...this.log.state(), unreadable: this.unreadable };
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
