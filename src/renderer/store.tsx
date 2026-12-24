import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { today as currentDay } from '../core/dates';
import { demoHousehold } from '../core/demo';
import { emptyHousehold, type AnyEntity, type EntityOf, type EntityType, type Household, type Mutation } from '../core/model';
import type { FoundListing, MarketSource } from '../core/market';
import type { Api, ErrorCode, Info, MarketState, MoveResult, Reply } from '../shared';
import type { Place, State } from '../storage/repository';

declare global {
  interface Window {
    hajs: Api;
  }
}

export const ERROR_TEXT: Record<ErrorCode, string> = {
  'wrong-password': 'To hasło nie pasuje. Spróbuj jeszcze raz.',
  'password-set': 'Ten portfel ma już hasło, ustalone na innym komputerze. Użyj go do otwarcia portfela.',
  'wrong-recovery-key': 'Ten klucz nie pasuje. Porównaj go z kartką. Jeśli utworzyliście później nowy klucz, stary już nie działa.',
  'damaged-vault': 'Plik vault.json jest uszkodzony. Przywróć jego wcześniejszą wersję, na przykład z historii Dysku Google.',
  'same-folder': 'Portfel już jest w tym folderze. Wybierz inny.',
  'other-household': 'W tym folderze jest już inny portfel. Wybierz inny folder.',
  locked: 'Dane są zablokowane. Otwórz portfel ponownie.',
  folder: 'Nie mogę odczytać albo zapisać plików w folderze danych. Sprawdź, czy folder istnieje i czy masz do niego dostęp.',
  network: 'Nie udało się pobrać wszystkich notowań. Zostają ostatnie znane ceny.',
  'market-key': 'EODHD nie przyjmuje Waszego klucza. Sprawdźcie go w Ustawieniach.',
  'market-limit': 'Źródło cen nie przyjmuje dziś więcej zapytań. Zostają ostatnie znane ceny, a jutro spróbuję ponownie.',
  'market-refused': 'Źródło nie podaje ceny jednej z pozycji. Zostaje ostatnia znana, a nową możecie wpisać ręcznie.',
  unknown: 'Coś poszło nie tak. Twoje zapisane dane są bezpieczne. Spróbuj jeszcze raz.',
};

type Phase = 'loading' | 'closed' | 'open' | 'demo';

interface Store {
  phase: Phase;
  info: Info;
  data: Household;
  conflicts: State['conflicts'];
  unreadable: string[];
  /** Computers that left this folder. */
  moves: State['moves'];
  today: string;
  error: ErrorCode | null;
  clearError(): void;
  chooseFolder(): Promise<void>;
  /** Null instead of a password means a wallet without one. */
  open(action: 'create' | 'unlock', password: string | null): Promise<boolean>;
  recover(recoveryKey: string, password: string): Promise<boolean>;
  /** Puts the current key on the screen. Resolves to false when the wallet does not know it. */
  showRecoveryKey(): Promise<boolean>;
  /** These two resolve to an error code, or null when the new key is on the screen. */
  createRecoveryKey(password: string): Promise<ErrorCode | null>;
  setPassword(password: string): Promise<ErrorCode | null>;
  /** The key on the screen. `fresh` until the user confirms that a new one is written down. */
  recoveryKey: { text: string; fresh: boolean } | null;
  hideRecoveryKey(): void;
  startDemo(): void;
  leave(): Promise<void>;
  /** Resolves to false when saving failed, so that forms can keep what was typed. */
  save(mutations: Mutation[]): Promise<boolean>;
  put<T extends EntityType>(type: T, entity: EntityOf<T>): Promise<boolean>;
  remove(type: EntityType, id: string): Promise<boolean>;
  resolve(type: EntityType, id: string, changeId: string): Promise<boolean>;
  /** Exchange rates and gold for everyone, funds and shares when this computer has a source for them. */
  refreshQuotes(): Promise<boolean>;
  market: Pick<MarketState, 'source' | 'hasKey'>;
  chooseMarket(source: MarketSource, key: string | null): Promise<boolean>;
  searchListings(text: string): Promise<Reply<FoundListing[]>>;
  /** The value is null when the user closed the folder picker. */
  move(to: Place): Promise<Reply<MoveResult | null>>;
  stay(): Promise<boolean>;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('Store is missing');
  return store;
}

export const newId = () => crypto.randomUUID();

const EMPTY: State = { household: emptyHousehold(), conflicts: [], unreadable: [], moves: [] };
const NO_INFO: Info = { folder: null, hasVault: false, hasRecoveryKey: false, withoutPassword: false, device: '' };
const NO_MARKET: MarketState = { source: 'none', hasKey: false, quotes: [] };
const RELOAD_EVERY = 30_000;

function applyLocally(household: Household, mutations: Mutation[]): Household {
  const next = { ...household } as Record<EntityType, AnyEntity[]>;
  for (const { type, id, data } of mutations) {
    const others = next[type].filter((entity) => entity.id !== id);
    next[type] = data ? [...others, data] : others;
  }
  return next as Household;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState(NO_INFO);
  const [state, setState] = useState(EMPTY);
  const [market, setMarket] = useState(NO_MARKET);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [recoveryKey, setRecoveryKey] = useState<Store['recoveryKey']>(null);
  const [today, setToday] = useState(() => currentDay());

  const accept = useCallback((reply: Reply<State>): boolean => {
    if (reply.ok) setState(reply.value);
    else setError(reply.error);
    return reply.ok;
  }, []);

  useEffect(() => {
    void (async () => {
      const value = await window.hajs.info();
      setInfo(value);
      // A wallet without a password opens on its own.
      const opened = value.withoutPassword && accept(await window.hajs.unlock(null));
      setPhase(opened ? 'open' : 'closed');
    })();
  }, [accept]);

  // Changes from other computers arrive through the shared folder.
  useEffect(() => {
    if (phase !== 'open' && phase !== 'demo') return;
    const refresh = () => {
      setToday(currentDay());
      if (phase === 'open' && !document.hidden) void window.hajs.reload().then(accept);
    };
    const timer = setInterval(refresh, RELOAD_EVERY);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [phase, accept]);

  // Once after opening and once every new day. Being offline is no reason to complain.
  useEffect(() => {
    if (phase !== 'open') return;
    let current = true;
    const show = (reply: Reply<MarketState>) => {
      if (current && reply.ok) setMarket(reply.value);
    };
    void (async () => {
      show(await window.hajs.market());
      const [rates, prices] = await Promise.all([window.hajs.refreshQuotes(), window.hajs.refreshMarket()]);
      if (current && rates.ok) setState(rates.value);
      show(prices.ok ? prices : await window.hajs.market());
      if (current && !prices.ok && prices.error === 'market-key') setError(prices.error);
    })();
    return () => {
      current = false;
    };
  }, [phase, today]);

  const data = useMemo(() => ({ ...state.household, marketQuote: market.quotes }), [state.household, market.quotes]);

  const store = useMemo<Store>(() => {
    const save = async (mutations: Mutation[]) => {
      if (phase === 'demo') {
        setState((current) => ({ ...current, household: applyLocally(current.household, mutations) }));
        return true;
      }
      return accept(await window.hajs.save(mutations));
    };
    const enter = async (reply: Reply<State>) => {
      const ok = accept(reply);
      // Also after a failure: another computer may have set a password.
      setInfo(await window.hajs.info());
      if (ok) setPhase('open');
      return ok;
    };
    const showNewKey = async (reply: Reply<string>) => {
      if (reply.ok) setRecoveryKey({ text: reply.value, fresh: true });
      setInfo(await window.hajs.info());
      return reply.ok ? null : reply.error;
    };
    return {
      phase,
      info,
      data,
      market,
      conflicts: state.conflicts,
      unreadable: state.unreadable,
      moves: state.moves,
      today,
      error,
      clearError: () => setError(null),
      chooseFolder: async () => {
        setError(null);
        setInfo(await window.hajs.chooseFolder());
      },
      open: async (action, password) => {
        setError(null);
        let reply: Reply<State>;
        if (action === 'create') {
          const created = await window.hajs.create(password);
          if (created.ok && created.value.recoveryKey) setRecoveryKey({ text: created.value.recoveryKey, fresh: true });
          reply = created.ok ? { ok: true, value: created.value.state } : created;
        } else {
          reply = await window.hajs.unlock(password);
        }
        return enter(reply);
      },
      recover: async (recoveryKey, password) => {
        setError(null);
        return enter(await window.hajs.recover(recoveryKey, password));
      },
      showRecoveryKey: async () => {
        const reply = await window.hajs.recoveryKey();
        if (!reply.ok) setError(reply.error);
        else if (reply.value) setRecoveryKey({ text: reply.value, fresh: false });
        return !reply.ok || reply.value !== null;
      },
      createRecoveryKey: async (password) => showNewKey(await window.hajs.newRecoveryKey(password)),
      setPassword: async (password) => showNewKey(await window.hajs.setPassword(password)),
      recoveryKey,
      hideRecoveryKey: () => setRecoveryKey(null),
      startDemo: () => {
        setError(null);
        setState({ ...EMPTY, household: demoHousehold(today) });
        setPhase('demo');
      },
      leave: async () => {
        await window.hajs.lock();
        setState(EMPTY);
        setMarket(NO_MARKET);
        setRecoveryKey(null);
        setError(null);
        setInfo(await window.hajs.info());
        setPhase('closed');
      },
      save,
      put: (type, entity) => save([{ type, id: entity.id, data: entity }]),
      remove: (type, id) => save([{ type, id, data: null }]),
      resolve: async (type, id, changeId) => accept(await window.hajs.resolve(type, id, changeId)),
      refreshQuotes: async () => {
        if (phase === 'demo') return true;
        const [rates, prices] = await Promise.all([window.hajs.refreshQuotes(), window.hajs.refreshMarket()]);
        // Some quotes may have been saved even though others failed.
        if (!accept(rates)) accept(await window.hajs.reload());
        const known = prices.ok ? prices : await window.hajs.market();
        if (known.ok) setMarket(known.value);
        if (!prices.ok) setError(prices.error);
        return rates.ok && prices.ok;
      },
      chooseMarket: async (source, key) => {
        const reply = await window.hajs.chooseMarket(source, key);
        if (reply.ok) setMarket(reply.value);
        else setError(reply.error);
        return reply.ok;
      },
      searchListings: (text) => window.hajs.searchListings(text),
      move: async (to) => {
        const reply = await window.hajs.move(to);
        if (reply.ok && reply.value) {
          setState(reply.value.state);
          setInfo(await window.hajs.info());
        }
        return reply;
      },
      stay: async () => accept(await window.hajs.stay()),
    };
  }, [phase, info, state, data, market, today, error, recoveryKey, accept]);

  return <StoreContext value={store}>{children}</StoreContext>;
}
