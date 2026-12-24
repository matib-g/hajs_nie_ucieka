import type { EntityType, Mutation } from './core/model';
import type { State } from './storage/repository';

/** What the window may ask the main process to do. */
export interface Api {
  info(): Promise<Info>;
  /** Opens the system folder picker. The path never comes from the window. */
  chooseFolder(): Promise<Info>;
  create(password: string): Promise<Reply<{ state: State; recoveryKey: string }>>;
  unlock(password: string): Promise<Reply<State>>;
  /** Sets a new password with the help of the recovery key. */
  recover(recoveryKey: string, password: string): Promise<Reply<State>>;
  newRecoveryKey(password: string): Promise<Reply<string>>;
  lock(): Promise<void>;
  reload(): Promise<Reply<State>>;
  save(mutations: Mutation[]): Promise<Reply<State>>;
  resolve(type: EntityType, id: string, changeId: string): Promise<Reply<State>>;
  refreshQuotes(): Promise<Reply<State>>;
}

export interface Info {
  folder: string | null;
  hasVault: boolean;
  hasRecoveryKey: boolean;
  device: string;
}

export type ErrorCode = 'wrong-password' | 'wrong-recovery-key' | 'damaged-vault' | 'locked' | 'folder' | 'network' | 'unknown';
export type Reply<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };

export const MIN_PASSWORD_LENGTH = 10;
