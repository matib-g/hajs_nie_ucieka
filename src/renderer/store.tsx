import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { today as currentDay } from '../core/dates';
import { demoHousehold } from '../core/demo';
import { emptyHousehold, type AnyEntity, type EntityOf, type EntityType, type Household, type Mutation } from '../core/model';
import type { Api, ErrorCode, Info, MoveResult, Reply } from '../shared';
import type { Place, State } from '../storage/repository';

declare global {
  interface Window {
    hajs: Api;
  }
}

export const ERROR_TEXT: Record<ErrorCode, string> = {
  'wrong-password': 'To hasło nie pasuje. Spróbuj jeszcze raz.',
  'wrong-recovery-key': 'Ten klucz nie pasuje. Porównaj go z kartką. Jeśli utworzyliście później nowy klucz, stary już nie działa.',
  'damaged-vault': 'Plik vault.json jest uszkodzony. Przywróć jego wcześniejszą wersję, na przykład z historii Dysku Google.',
  'same-folder': 'Portfel już jest w tym folderze. Wybierz inny.',
  'other-household': 'W tym folderze jest już inny portfel. Wybierz inny folder.',
  locked: 'Dane są zablokowane. Otwórz aplikację ponownie i wpisz hasło.',
  folder: 'Nie mogę odczytać albo zapisać plików w folderze danych. Sprawdź, czy folder istnieje i czy masz do niego dostęp.',
  network: 'Nie udało się pobrać wszystkich notowań. Zostają ostatnie znane ceny.',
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
  open(action: 'create' | 'unlock', password: string): Promise<boolean>;
  recover(recoveryKey: string, password: string): Promise<boolean>;
  /** Resolves to an error code, or null when the new key is on the screen. */
  createRecoveryKey(password: string): Promise<ErrorCode | null>;
  /** Set only until the user confirms that the key is written down. */
  newRecoveryKey: string | null;
  forgetRecoveryKey(): void;
  startDemo(): void;
  leave(): Promise<void>;
  /** Resolves to false when saving failed, so that forms can keep what was typed. */
  save(mutations: Mutation[]): Promise<boolean>;
  put<T extends EntityType>(type: T, entity: EntityOf<T>): Promise<boolean>;
  remove(type: EntityType, id: string): Promise<boolean>;
  resolve(type: EntityType, id: string, changeId: string): Promise<boolean>;
  refreshQuotes(): Promise<boolean>;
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
const NO_INFO: Info = { folder: null, hasVault: false, hasRecoveryKey: false, device: '' };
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
  const [error, setError] = useState<ErrorCode | null>(null);
  const [newRecoveryKey, setNewRecoveryKey] = useState<string | null>(null);
  const [today, setToday] = useState(() => currentDay());

  const accept = useCallback((reply: Reply<State>): boolean => {
    if (reply.ok) setState(reply.value);
    else setError(reply.error);
    return reply.ok;
  }, []);

  useEffect(() => {
    void window.hajs.info().then((value) => {
      setInfo(value);
      setPhase('closed');
    });
  }, []);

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

  const store = useMemo<Store>(() => {
    const save = async (mutations: Mutation[]) => {
      if (phase === 'demo') {
        setState((current) => ({ ...current, household: applyLocally(current.household, mutations) }));
        return true;
      }
      return accept(await window.hajs.save(mutations));
    };
    const enter = async (reply: Reply<State>) => {
      if (!accept(reply)) return false;
      setInfo(await window.hajs.info());
      setPhase('open');
      return true;
    };
    return {
      phase,
      info,
      data: state.household,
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
          if (created.ok) setNewRecoveryKey(created.value.recoveryKey);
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
      createRecoveryKey: async (password) => {
        const reply = await window.hajs.newRecoveryKey(password);
        if (!reply.ok) return reply.error;
        setNewRecoveryKey(reply.value);
        setInfo(await window.hajs.info());
        return null;
      },
      newRecoveryKey,
      forgetRecoveryKey: () => setNewRecoveryKey(null),
      startDemo: () => {
        setError(null);
        setState({ ...EMPTY, household: demoHousehold(today) });
        setPhase('demo');
      },
      leave: async () => {
        await window.hajs.lock();
        setState(EMPTY);
        setNewRecoveryKey(null);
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
        const reply = await window.hajs.refreshQuotes();
        const ok = accept(reply);
        // Some quotes may have been saved even though others failed.
        if (!ok) accept(await window.hajs.reload());
        return ok;
      },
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
  }, [phase, info, state, today, error, newRecoveryKey, accept]);

  return <StoreContext value={store}>{children}</StoreContext>;
}
