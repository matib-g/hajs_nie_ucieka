import { useState } from 'react';
import { MIN_PASSWORD_LENGTH } from '../../shared';
import { GrosikFace, isNight } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { TextField } from '../components/ui';
import { ERROR_TEXT, useStore } from '../store';

export function Welcome() {
  const { info, error, chooseFolder, open, startDemo } = useStore();
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [problem, setProblem] = useState<{ field: 'password' | 'repeated'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const action = info.hasVault ? 'unlock' : 'create';

  const submit = async () => {
    if (action === 'create' && password.length < MIN_PASSWORD_LENGTH) {
      return setProblem({ field: 'password', text: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.` });
    }
    if (action === 'create' && password !== repeated) return setProblem({ field: 'repeated', text: 'Hasła są różne.' });
    setProblem(null);
    setBusy(true);
    const ok = await open(action, password);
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
            <h2 className="serif">{action === 'unlock' ? 'Otwórz portfel' : 'Ustal wspólne hasło'}</h2>
            <p style={{ overflowWrap: 'anywhere' }}>
              <span className="muted">Folder:</span> {info.folder}
            </p>
            {action === 'create' && <p>Hasło szyfruje dane. Aplikacja go nie zapisuje, więc bez niego nikt nie odczyta plików, także Wy. Zapiszcie je w menedżerze haseł.</p>}
            <div className="fields">
              <TextField
                key={action}
                label="Hasło"
                type="password"
                autoFocus
                value={password}
                error={problem?.field === 'password' ? problem.text : undefined}
                onChange={(value) => {
                  setPassword(value);
                  setProblem(null);
                }}
              />
              {action === 'create' && (
                <TextField label="Powtórz hasło" type="password" value={repeated} error={problem?.field === 'repeated' ? problem.text : undefined} onChange={setRepeated} />
              )}
            </div>
            <div className="row">
              <button className="button" disabled={busy || password === ''}>
                {busy ? 'Otwieram…' : action === 'unlock' ? 'Otwórz' : 'Utwórz portfel'}
              </button>
              <button type="button" className="button quiet" onClick={() => void chooseFolder()}>
                Inny folder
              </button>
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
