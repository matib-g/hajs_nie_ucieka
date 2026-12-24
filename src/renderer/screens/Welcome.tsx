import { useState } from 'react';
import { parseRecoveryKey } from '../../core/recoveryKey';
import { MIN_PASSWORD_LENGTH } from '../../shared';
import { GrosikFace, isNight } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { TextField } from '../components/ui';
import { ERROR_TEXT, useStore } from '../store';

const TITLE = { unlock: 'Otwórz portfel', create: 'Ustal wspólne hasło', recover: 'Ustal nowe hasło' };
const SUBMIT = { unlock: 'Otwórz', create: 'Utwórz portfel', recover: 'Zmień hasło i otwórz' };

export function Welcome() {
  const { info, error, clearError, chooseFolder, open, recover, startDemo } = useStore();
  const [forgotten, setForgotten] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [problem, setProblem] = useState<{ field: 'key' | 'password' | 'repeated'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const action = !info.hasVault ? 'create' : forgotten && info.hasRecoveryKey ? 'recover' : 'unlock';
  const setsPassword = action !== 'unlock';

  const switchTo = (recovering: boolean) => {
    setForgotten(recovering);
    setPassword('');
    setRepeated('');
    setProblem(null);
    clearError();
  };

  const submit = async () => {
    if (action === 'recover' && !parseRecoveryKey(recoveryKey)) {
      return setProblem({ field: 'key', text: 'Klucz ma 32 znaki, w 8 grupach po 4. Sprawdź, czy niczego nie brakuje.' });
    }
    if (setsPassword && password.length < MIN_PASSWORD_LENGTH) {
      return setProblem({ field: 'password', text: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.` });
    }
    if (setsPassword && password !== repeated) return setProblem({ field: 'repeated', text: 'Hasła są różne.' });
    setProblem(null);
    setBusy(true);
    const ok = await (action === 'recover' ? recover(recoveryKey, password) : open(action, password));
    if (!ok) setBusy(false);
  };

  return (
    <main className="welcome">
      <Hero pattern="wealth">
        <div className="row between" style={{ flexWrap: 'nowrap' }}>
          <div>
            <h1 className="serif" style={{ fontSize: 'clamp(38px, 7vw, 60px)', lineHeight: 1.05, fontWeight: 700 }}>
              Hajs nie ucieka
            </h1>
            <p style={{ marginTop: 10, fontSize: 18 }}>Majątek, długi, wydatki i podatki całej rodziny. Tylko na Waszych komputerach.</p>
          </div>
          <div className="grosik">
            <span className="breathe">
              <GrosikFace asleep={isNight()} />
            </span>
          </div>
        </div>
      </Hero>

      <section className="card stack" style={{ gap: 18 }}>
        {info.folder === null ? (
          <>
            <h2 className="serif">Gdzie trzymać dane?</h2>
            <p>Wybierz folder na komputerze albo wspólny folder w Dysku Google. Pliki będą zaszyfrowane.</p>
            <div>
              <button type="button" className="button" onClick={() => void chooseFolder()}>
                Wybierz folder
              </button>
            </div>
          </>
        ) : (
          <form
            className="stack"
            style={{ gap: 18 }}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy) void submit();
            }}
          >
            <h2 className="serif">{TITLE[action]}</h2>
            <p style={{ overflowWrap: 'anywhere' }}>
              <span className="muted">Folder:</span> {info.folder}
            </p>
            {action === 'create' && <p>Hasło szyfruje dane, a aplikacja go nie zapisuje. Za chwilę dostaniecie też klucz odzyskiwania na wypadek, gdybyście je zapomnieli.</p>}
            {action === 'recover' && <p>Przepisz klucz z kartki. Nowe hasło będzie obowiązywać na wszystkich komputerach.</p>}
            {action === 'recover' && (
              <div className="fields">
                <TextField
                  label="Klucz odzyskiwania"
                  autoFocus
                  value={recoveryKey}
                  error={problem?.field === 'key' ? problem.text : undefined}
                  hint="Wielkość liter, spacje i myślniki nie mają znaczenia."
                  onChange={(value) => {
                    setRecoveryKey(value);
                    setProblem(null);
                  }}
                />
              </div>
            )}
            <div className="fields">
              <TextField
                key={action}
                label={action === 'recover' ? 'Nowe hasło' : 'Hasło'}
                type="password"
                autoFocus={action !== 'recover'}
                value={password}
                error={problem?.field === 'password' ? problem.text : undefined}
                onChange={(value) => {
                  setPassword(value);
                  setProblem(null);
                }}
              />
              {setsPassword && (
                <TextField label="Powtórz hasło" type="password" value={repeated} error={problem?.field === 'repeated' ? problem.text : undefined} onChange={setRepeated} />
              )}
            </div>
            <div className="row">
              <button className="button" disabled={busy || password === ''}>
                {busy ? 'Otwieram…' : SUBMIT[action]}
              </button>
              <button type="button" className="button quiet" onClick={() => void chooseFolder()}>
                Inny folder
              </button>
              {action === 'unlock' && info.hasRecoveryKey && (
                <button type="button" className="button quiet" onClick={() => switchTo(true)}>
                  Nie pamiętam hasła
                </button>
              )}
              {action === 'recover' && (
                <button type="button" className="button quiet" onClick={() => switchTo(false)}>
                  Mam hasło
                </button>
              )}
            </div>
          </form>
        )}
        {error && (
          <div className="message error" role="alert">
            {ERROR_TEXT[error]}
          </div>
        )}
      </section>

      <section className="card soft row between">
        <p>Chcesz się tylko rozejrzeć? Demo pokazuje zmyśloną rodzinę i niczego nie zapisuje.</p>
        <button type="button" className="button quiet" style={{ background: 'var(--card)' }} onClick={startDemo}>
          Zobacz demo
        </button>
      </section>
    </main>
  );
}
