import type { EntityType, Mutation } from './core/model';
import type { State } from './storage/repository';

/** What the window may ask the main process to do. */
export interface Api {
  info(): Promise<Info>;
  /** Opens the system folder picker. The path never comes from the window. */
  chooseFolder(): Promise<Info>;
  create(password: string): Promise<Reply<State>>;
  unlock(password: string): Promise<Reply<State>>;
  lock(): Promise<void>;
  reload(): Promise<Reply<State>>;
  save(mutations: Mutation[]): Promise<Reply<State>>;
  resolve(type: EntityType, id: string, changeId: string): Promise<Reply<State>>;
  refreshQuotes(): Promise<Reply<State>>;
}

export interface Info {
  folder: string | null;
  hasVault: boolean;
  device: string;
}

export type ErrorCode = 'wrong-password' | 'damaged-vault' | 'locked' | 'folder' | 'network' | 'unknown';
export type Reply<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };

export const MIN_PASSWORD_LENGTH = 10;
