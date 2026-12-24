import { useState } from 'react';
import type { ErrorCode, MoveResult } from '../../shared';
import type { Move, Place } from '../../storage/repository';
import { longDate } from '../format';
import { ERROR_TEXT, useStore } from '../store';
import { Icon, type IconName } from './icons';
import { Dialog } from './ui';

const PLACES: { to: Place; icon: IconName; title: string; note: string }[] = [
  {
    to: 'drive',
    icon: 'cloud',
    title: 'Na Dysk Google',
    note: 'Z portfela korzysta cała rodzina. Na tym komputerze musi działać aplikacja Dysk Google.',
  },
  {
    to: 'computer',
    icon: 'laptop',
    title: 'Na ten komputer',
    note: 'Portfel jest tylko tutaj. Wpisy z innych komputerów przestaną docierać, a Twoje nie trafią do nich.',
  },
];

/** Copies the wallet to a folder the user picks and switches this computer to it. */
export function MoveWallet({ onClose }: { onClose(): void }) {
  const { move, info } = useStore();
  const [busy, setBusy] = useState<Place | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [done, setDone] = useState<(MoveResult & { to: Place }) | null>(null);

  const start = async (to: Place) => {
    setError(null);
    setBusy(to);
    const reply = await move(to);
    setBusy(null);
    if (!reply.ok) setError(reply.error);
    else if (reply.value) setDone({ ...reply.value, to });
  };

  if (done) {
    return (
      <Dialog title="Portfel przeniesiony" onClose={onClose}>
        <div className="stack" style={{ gap: 14, marginTop: 14 }}>
          <p style={{ overflowWrap: 'anywhere' }}>
            <span className="muted">Nowy folder:</span> {info.folder}
          </p>
          {done.joined && (
            <p>
              Ten portfel był już w tym folderze, więc połączyłem wpisy z obu miejsc.{' '}
              {info.withoutPassword
                ? 'Tam nie ma hasła, więc odczyta go każdy, kto ma dostęp do tego folderu. Hasło ustalicie w Ustawieniach.'
                : 'Obowiązuje tamto hasło i tamten klucz odzyskiwania.'}
            </p>
          )}
          {done.to === 'drive' && (
            <p>Poczekajcie, aż Dysk Google wyśle pliki. Potem na drugim komputerze wybierzcie ten sam folder i otwórzcie portfel tak jak tutaj.</p>
          )}
          <p style={{ overflowWrap: 'anywhere' }}>
            <span className="muted">Stare pliki zostały w:</span> {done.from}.{' '}
            {done.to === 'drive'
              ? 'Możecie je usunąć, gdy sprawdzicie, że wszystko się zgadza.'
              : 'Jeśli to wspólny folder, usuńcie je dopiero wtedy, gdy nikt już z nich nie korzysta.'}
          </p>
          <div className="row">
            <button type="button" className="button" onClick={onClose}>
              Gotowe
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Przenieś portfel" onClose={() => !busy && onClose()}>
      <div className="stack" style={{ gap: 12, marginTop: 14 }}>
        <p>Skopiuję wszystkie dane, sprawdzę je i dopiero wtedy przełączę ten komputer na nowy folder. Stare pliki zostaną na miejscu.</p>
        {PLACES.map(({ to, icon, title, note }) => (
          <button key={to} type="button" className="position place" disabled={busy !== null} onClick={() => void start(to)}>
            <span className="tile">
              <Icon name={icon} />
            </span>
            <span className="grow">
              <span className="line-title">{title}</span>
              <span className="line-note">{note}</span>
              {to === 'drive' && info.withoutPassword && (
                <span className="line-note missing">
                  Portfel nie ma hasła, więc odczyta go każdy, kto ma dostęp do tego folderu lub konta Google. Najlepiej najpierw ustalcie hasło w Ustawieniach.
                </span>
              )}
            </span>
            <Icon name="right" size={18} className="arrow" />
          </button>
        ))}
        <div className={error ? 'message error' : 'message'} role={error ? 'alert' : 'status'}>
          {error ? `${ERROR_TEXT[error]} Portfel został tam, gdzie był.` : busy && 'Grosik pakuje kartony…'}
        </div>
      </div>
    </Dialog>
  );
}

const SEEN_KEY = 'seen-moves';
const idOf = (move: Move) => `${move.device}@${move.at}`;

function seenMoves(): string[] {
  try {
    const seen: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(seen) ? seen.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Tells who left this folder, because their new entries no longer arrive here. */
export function MoveNotices() {
  const { moves, info, stay } = useStore();
  const [seen, setSeen] = useState(seenMoves);
  const [moving, setMoving] = useState(false);
  const dismiss = async (move: Move) => {
    if (move.device === info.device && !(await stay())) return;
    const next = [...seen, idOf(move)];
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    setSeen(next);
  };
  return (
    <>
      {moves
        .filter((move) => !seen.includes(idOf(move)))
        .map((move) => {
          const own = move.device === info.device;
          const place = move.to === 'drive' ? `do folderu „${move.folder}” w Dysku Google` : 'na swój dysk';
          return (
            <div className="notice" key={idOf(move)}>
              <span style={{ flex: '1 1 280px', overflowWrap: 'anywhere' }}>
                {own ? `To stary folder. Ten komputer przeniósł portfel ${place}` : `Komputer ${move.device} przeniósł portfel ${place}`} ({longDate(move.at.slice(0, 10))}).{' '}
                {own ? 'Wpisy dodane tutaj tam nie trafią.' : 'Jego nowe wpisy już tu nie docierają.'}
              </span>
              <span className="row">
                {(own || move.to === 'drive') && (
                  <button type="button" className="button" onClick={() => setMoving(true)}>
                    Przejdź do nowego folderu
                  </button>
                )}
                <button type="button" className="button quiet" onClick={() => void dismiss(move)}>
                  Zostaję tutaj
                </button>
              </span>
            </div>
          );
        })}
      {moving && <MoveWallet onClose={() => setMoving(false)} />}
    </>
  );
}
