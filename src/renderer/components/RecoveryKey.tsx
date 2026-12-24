import { createPortal } from 'react-dom';
import { longDate } from '../format';
import { useStore } from '../store';
import { Dialog } from './ui';

/** Shows the recovery key and prints it on a separate sheet. */
export function RecoveryKey() {
  const { recoveryKey, hideRecoveryKey, today } = useStore();
  if (!recoveryKey) return null;
  const groups = recoveryKey.text.split('-');
  return (
    <>
      <Dialog title="Klucz odzyskiwania" onClose={hideRecoveryKey}>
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
            <strong>Każdy, kto ma klucz i Wasze pliki, odczyta je bez hasła.</strong> Trzymajcie go z dala od Dysku Google. Gdy kartka się zgubi, wydrukujecie ten sam klucz jeszcze raz w Ustawieniach.
          </p>
          <div className="row">
            <button type="button" className="button" onClick={() => window.print()}>
              Drukuj
            </button>
            <button type="button" className="button quiet" onClick={hideRecoveryKey}>
              {recoveryKey.fresh ? 'Mam zapisany klucz' : 'Gotowe'}
            </button>
          </div>
        </div>
      </Dialog>
      {createPortal(
        <section className="print-sheet" aria-hidden="true">
          <h1>Hajs nie ucieka: klucz odzyskiwania</h1>
          <p>Wydrukowany {longDate(today)}</p>
          <p className="recovery-key">{recoveryKey.text}</p>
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
