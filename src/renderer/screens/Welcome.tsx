import { useState } from 'react';
import { parseRecoveryKey } from '../../core/recoveryKey';
import { GrosikFace, isNight } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { Segmented, TextField } from '../components/ui';
import { newPasswordProblem, type PasswordProblem } from '../forms/newPassword';
import { ERROR_TEXT, useStore } from '../store';

const TITLE = { unlock: 'Otwórz portfel', create: 'Jak otwierać portfel?', recover: 'Ustal nowe hasło' };
const SUBMIT = { unlock: 'Otwórz', create: 'Utwórz portfel', recover: 'Zmień hasło i otwórz' };

export function Welcome() {
  const { info, error, clearError, chooseFolder, open, recover, startDemo } = useStore();
  const [forgotten, setForgotten] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [protection, setProtection] = useState<'password' | 'none'>('password');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [problem, setProblem] = useState<PasswordProblem | { field: 'key'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const action = !info.hasVault ? 'create' : forgotten && info.hasRecoveryKey ? 'recover' : 'unlock';
  const usesPassword = action === 'create' ? protection === 'password' : !info.withoutPassword;
  const setsPassword = usesPassword && action !== 'unlock';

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
    const wrong = setsPassword ? newPasswordProblem(password, repeated) : null;
    if (wrong) return setProblem(wrong);
    setProblem(null);
    setBusy(true);
    const ok = await (action === 'recover' ? recover(recoveryKey, password) : open(action, usesPassword ? password : null));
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
            <p>Wybierz folder na komputerze albo wspólny folder w Dysku Google. W następnym kroku zdecydujecie, czy chronić go hasłem.</p>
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
            {action === 'create' && (
              <>
                <Segmented
                  label="Ochrona portfela"
                  value={protection}
                  options={[
                    { value: 'password', label: 'Z hasłem' },
                    { value: 'none', label: 'Bez hasła' },
                  ]}
                  onChange={(value) => {
                    setProtection(value);
                    setProblem(null);
                  }}
                />
                {protection === 'password' ? (
                  <p>Wspólne hasło szyfruje dane, a aplikacja go nie zapisuje. Za chwilę dostaniecie też klucz odzyskiwania na wypadek, gdybyście je zapomnieli.</p>
                ) : (
                  <p>
                    Aplikacja otworzy się od razu, bez logowania. <strong>Dane nie będą chronione:</strong> przeczyta je każdy, kto ma dostęp do tego komputera lub folderu, a na Dysku Google także do Waszego konta Google. Hasło możecie ustalić później w Ustawieniach.
                  </p>
                )}
              </>
            )}
            {action === 'unlock' && info.withoutPassword && <p>Ten portfel nie ma hasła.</p>}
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
            {usesPassword && (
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
            )}
            <div className="row">
              <button className="button" disabled={busy || (usesPassword && password === '')}>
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
