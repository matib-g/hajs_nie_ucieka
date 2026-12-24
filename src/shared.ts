import type { FoundListing, MarketSource } from './core/market';
import type { EntityType, MarketQuote, Mutation } from './core/model';
import type { Place, State } from './storage/repository';

/** What the window may ask the main process to do. */
export interface Api {
  info(): Promise<Info>;
  /** Opens the system folder picker. The path never comes from the window. */
  chooseFolder(): Promise<Info>;
  /** Null creates a wallet without a password, which has no recovery key. */
  create(password: string | null): Promise<Reply<{ state: State; recoveryKey: string | null }>>;
  /** Null opens a wallet that has no password. */
  unlock(password: string | null): Promise<Reply<State>>;
  /** Sets a new password with the help of the recovery key. */
  recover(recoveryKey: string, password: string): Promise<Reply<State>>;
  /** Null when the wallet was made by a version that did not keep its key. */
  recoveryKey(): Promise<Reply<string | null>>;
  newRecoveryKey(password: string): Promise<Reply<string>>;
  /** Protects a wallet that had no password. Returns its recovery key. */
  setPassword(password: string): Promise<Reply<string>>;
  lock(): Promise<void>;
  reload(): Promise<Reply<State>>;
  save(mutations: Mutation[]): Promise<Reply<State>>;
  resolve(type: EntityType, id: string, changeId: string): Promise<Reply<State>>;
  refreshQuotes(): Promise<Reply<State>>;
  /** Prices of funds and shares, and where this computer takes them from. */
  market(): Promise<Reply<MarketState>>;
  chooseMarket(source: MarketSource, key: string | null): Promise<Reply<MarketState>>;
  searchListings(text: string): Promise<Reply<FoundListing[]>>;
  refreshMarket(): Promise<Reply<MarketState>>;
  /** Asks for a folder and moves the household there. Null when the user closes the picker. */
  move(to: Place): Promise<Reply<MoveResult | null>>;
  /** Keeps this computer in a folder that it had left. */
  stay(): Promise<Reply<State>>;
}

export interface MarketState {
  source: MarketSource;
  /** Whether a key to EODHD is saved here. The key itself never goes back to the window. */
  hasKey: boolean;
  quotes: MarketQuote[];
}

export interface MoveResult {
  state: State;
  /** The previous folder, whose files stay where they are. */
  from: string;
  /** The new folder already had this household, so both were joined. */
  joined: boolean;
}

export interface Info {
  folder: string | null;
  hasVault: boolean;
  hasRecoveryKey: boolean;
  withoutPassword: boolean;
  device: string;
}

export type ErrorCode =
  | 'wrong-password'
  | 'password-set'
  | 'wrong-recovery-key'
  | 'damaged-vault'
  | 'same-folder'
  | 'other-household'
  | 'locked'
  | 'folder'
  | 'network'
  | 'market-key'
  | 'market-limit'
  | 'market-refused'
  | 'unknown';
export type Reply<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };

export const MIN_PASSWORD_LENGTH = 10;

/** The author's profile, linked in the footer. The only address the window may open, always in the browser. */
export const AUTHOR_PAGE = 'https://www.linkedin.com/in/mateusz-bulanda-gorol/';
