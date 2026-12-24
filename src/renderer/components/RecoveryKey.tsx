import { createPortal } from 'react-dom';
import { longDate } from '../format';
import { useStore } from '../store';
import { Dialog } from './ui';

/** Shows a new key once. The app cannot show it again, only replace it. */
export function RecoveryKey() {
  const { newRecoveryKey, forgetRecoveryKey, today } = useStore();
  if (!newRecoveryKey) return null;
  const groups = newRecoveryKey.split('-');
  return (
    <>
      <Dialog title="Klucz odzyskiwania" onClose={forgetRecoveryKey}>
        <div className="stack" style={{ gap: 18, marginTop: 14 }}>
          <p>Gdy zapomnicie hasła, tym kluczem otworzycie portfel i ustalicie nowe. Wydrukujcie go albo przepiszcie na kartkę.</p>
          <p className="recovery-key" data-testid="recovery-key">
            {groups.map((group, index) => (
              <span key={index}>
                {group}
                {index < groups.length - 1 && '-'}
              </span>
            ))}
          </p>
          <p>
            <strong>Każdy, kto ma klucz i Wasze pliki, odczyta je bez hasła.</strong> Trzymajcie go z dala od Dysku Google. Aplikacja nie pokaże go drugi raz, ale w Ustawieniach można utworzyć nowy.
          </p>
          <div className="row">
            <button type="button" className="button" onClick={() => window.print()}>
              Drukuj
            </button>
            <button type="button" className="button quiet" onClick={forgetRecoveryKey}>
              Mam zapisany klucz
            </button>
          </div>
        </div>
      </Dialog>
      {createPortal(
        <section className="print-sheet" aria-hidden="true">
          <h1>Hajs nie ucieka: klucz odzyskiwania</h1>
          <p>Utworzony {longDate(today)}</p>
          <p className="recovery-key">{newRecoveryKey}</p>
          <ol>
            <li>Otwórz aplikację i wybierz folder z danymi.</li>
            <li>Kliknij „Nie pamiętam hasła”.</li>
            <li>Przepisz klucz i ustal nowe hasło dla całej rodziny.</li>
          </ol>
          <p>Trzymaj tę kartkę jak dokumenty. Kto ma klucz i pliki, odczyta dane bez hasła.</p>
        </section>,
        document.body,
      )}
    </>
  );
}
