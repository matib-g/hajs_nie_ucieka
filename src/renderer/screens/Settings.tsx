import { useState } from 'react';
import type { Person } from '../../core/model';
import { Hero } from '../components/Hero';
import { Icon } from '../components/icons';
import { Dialog, TextField } from '../components/ui';
import { FormDialog } from '../forms/FormDialog';
import { MarketKeyForm } from '../forms/MarketKeyForm';
import { newPasswordProblem, type PasswordProblem } from '../forms/newPassword';
import { useForm } from '../forms/useForm';
import { plural } from '../format';
import { ERROR_TEXT, newId, useStore } from '../store';

function PersonForm({ person, onClose }: { person?: Person; onClose(): void }) {
  const { data } = useStore();
  const form = useForm({ name: person?.name ?? '' });
  const used =
    person &&
    (data.asset.some((item) => item.personId === person.id) ||
      data.income.some((item) => item.personId === person.id) ||
      data.contribution.some((item) => item.personId === person.id));
  return (
    <FormDialog
      title={person ? 'Edytuj osobę' : 'Dodaj osobę'}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = person?.id ?? newId();
          return [{ type: 'person' as const, id, data: { id, name: read.text('name') } }];
        })
      }
      remove={person && !used ? { label: 'Usuń', confirm: 'Na pewno usunąć?', mutations: () => [{ type: 'person', id: person.id, data: null }] } : undefined}
    >
      <TextField label="Imię" autoFocus {...(used && { hint: 'Tej osoby nie można usunąć, bo ma swoje aktywa, dochody albo wpłaty.' })} {...form.bind('name')} />
    </FormDialog>
  );
}

/** `unknown`: there is a key on paper, but the wallet cannot show it. */
function NewKeyForm({ replaces, unknown, onClose }: { replaces: boolean; unknown: boolean; onClose(): void }) {
  const { createRecoveryKey } = useStore();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const error = await createRecoveryKey(password);
    if (!error) return onClose();
    setProblem(ERROR_TEXT[error]);
    setBusy(false);
  };
  return (
    <Dialog title="Nowy klucz odzyskiwania" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && password) void submit();
        }}
      >
        {unknown && <p>Ten portfel powstał w starszej wersji aplikacji, która nie zachowywała klucza, więc nie można wydrukować go ponownie. Nowy wydrukujecie już zawsze.</p>}
        {replaces && <p>Poprzedni klucz przestanie działać, więc zniszczcie starą kartkę.</p>}
        <TextField label="Obecne hasło" type="password" autoFocus value={password} error={problem} onChange={setPassword} />
        <div className="row">
          <button className="button" disabled={busy || password === ''}>
            Utwórz klucz
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Anuluj
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function SetPasswordForm({ onClose }: { onClose(): void }) {
  const { setPassword: protect } = useStore();
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [problem, setProblem] = useState<PasswordProblem | null>(null);
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const wrong = newPasswordProblem(password, repeated);
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    const error = await protect(password);
    if (!error) return onClose();
    setFailure(ERROR_TEXT[error]);
    setBusy(false);
  };
  return (
    <Dialog title="Ustal wspólne hasło" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit();
        }}
      >
        <p>Od następnego otwarcia aplikacja zapyta o hasło na każdym komputerze. Dostaniecie też klucz odzyskiwania.</p>
        <div className="fields">
          <TextField label="Hasło" type="password" autoFocus value={password} error={problem?.field === 'password' ? problem.text : undefined} onChange={setPassword} />
          <TextField label="Powtórz hasło" type="password" value={repeated} error={problem?.field === 'repeated' ? problem.text : undefined} onChange={setRepeated} />
        </div>
        <p className="small muted">
          Wcześniejsza kopia pliku vault.json nadal otworzy dane bez hasła. Jeśli folder jest na Dysku Google, usuńcie ją na stronie Dysku: prawy przycisk na pliku, a potem zarządzanie wersjami.
        </p>
        {failure && (
          <div className="message error" role="alert">
            {failure}
          </div>
        )}
        <div className="row">
          <button className="button" disabled={busy || password === ''}>
            Ustal hasło
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Anuluj
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function Settings({ onTutorial }: { onTutorial(): void }) {
  const { data, info, phase, unreadable, leave, showRecoveryKey, market } = useStore();
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const [creatingKey, setCreatingKey] = useState<'new' | 'unknown' | null>(null);
  const [settingPassword, setSettingPassword] = useState(false);
  const [addingMarketKey, setAddingMarketKey] = useState(false);
  const demo = phase === 'demo';
  return (
    <div className="screen">
      <Hero pattern="wealth">
        <h1>Ustawienia</h1>
        <div className="hero-value serif" style={{ fontSize: 'clamp(34px, 4.4vw, 52px)' }}>
          {data.person.length === 0 ? 'Kto tu mieszka?' : data.person.map((person) => person.name).join(', ')}
        </div>
      </Hero>
      <div className="columns">
        <section className="card">
          <div className="card-head">
            <h2 className="serif">Osoby</h2>
            <button type="button" className="button" onClick={() => setEditing('new')}>
              Dodaj osobę
            </button>
          </div>
          {data.person.length === 0 && <p className="empty">Osoba jest potrzebna do dochodów, podatku oraz kont IKE, IKZE i OKI.</p>}
          {data.person.map((person) => (
            <div className="line" key={person.id}>
              <span className="grow line-title">{person.name}</span>
              <button type="button" className="icon-button" aria-label={`Edytuj: ${person.name}`} onClick={() => setEditing(person)}>
                <Icon name="pencil" size={16} />
              </button>
            </div>
          ))}
        </section>
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Dane
          </h2>
          {demo ? (
            <p>To tryb demo ze zmyśloną rodziną. Zmiany znikną po wyjściu.</p>
          ) : (
            <>
              <p style={{ overflowWrap: 'anywhere' }}>
                <span className="muted">Folder:</span> {info.folder}
              </p>
              <p>
                <span className="muted">Ten komputer:</span> {info.device}
              </p>
              <p style={{ marginTop: 10 }}>
                {info.withoutPassword
                  ? 'Portfel nie ma hasła. Dane przeczyta każdy, kto ma dostęp do tego komputera lub folderu, a na Dysku Google także do Waszego konta Google.'
                  : info.hasRecoveryKey
                    ? 'Pliki są zaszyfrowane hasłem, którego aplikacja nigdzie nie zapisuje. Gdy je zapomnicie, pomoże klucz odzyskiwania. Jeśli kartka się zgubi, wydrukujcie go jeszcze raz.'
                    : 'Pliki są zaszyfrowane hasłem, którego aplikacja nigdzie nie zapisuje. Nie macie klucza odzyskiwania, więc bez hasła nikt nie odczyta danych.'}
              </p>
              {unreadable.length > 0 && (
                <div className="message error" style={{ marginTop: 14 }}>
                  Nie mogę odczytać: {plural(unreadable.length, 'plik', 'pliki', 'plików')}. Dysk Google może je jeszcze pobierać.
                  <ul className="tiny">
                    {unreadable.map((path) => (
                      <li key={path}>changes/{path}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <div className="row" style={{ marginTop: 16 }}>
            {!demo && info.withoutPassword && (
              <button type="button" className="button" onClick={() => setSettingPassword(true)}>
                Ustal hasło
              </button>
            )}
            {!demo && info.hasRecoveryKey && (
              <button type="button" className="button" onClick={async () => (await showRecoveryKey()) || setCreatingKey('unknown')}>
                Wydrukuj klucz odzyskiwania
              </button>
            )}
            {!demo && !info.withoutPassword && (
              <button type="button" className={info.hasRecoveryKey ? 'button quiet' : 'button'} onClick={() => setCreatingKey('new')}>
                {info.hasRecoveryKey ? 'Nowy klucz' : 'Utwórz klucz odzyskiwania'}
              </button>
            )}
            <button type="button" className="button quiet" onClick={() => void leave()}>
              {demo ? 'Wyjdź z demo' : info.withoutPassword ? 'Zamknij portfel' : 'Zablokuj'}
            </button>
          </div>
        </section>
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Notowania
          </h2>
          <p>Kursy walut i cena złota pochodzą z publicznego API NBP. Aplikacja wysyła tylko nazwę waluty.</p>
          <p style={{ marginTop: 10 }}>
            {market.hasKey
              ? 'Ceny ETF-ów i akcji pobierają się z EODHD raz dziennie. EODHD widzi symbole, o które pyta Wasze konto, ale nie liczbę jednostek ani kwoty.'
              : 'Ceny ETF-ów i akcji wpisujecie ręcznie. Z darmowym kluczem EODHD mogą pobierać się same.'}
          </p>
          {!demo && (
            <button type="button" className="button quiet" style={{ marginTop: 16 }} onClick={() => setAddingMarketKey(true)}>
              {market.hasKey ? 'Zmień klucz do notowań' : 'Dodaj klucz do notowań'}
            </button>
          )}
        </section>
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Pomoc
          </h2>
          <p>Cztery krótkie kroki: od czego zacząć, gdzie są dane i jak działa klucz odzyskiwania.</p>
          <div className="row" style={{ marginTop: 16 }}>
            <button type="button" className="button quiet" onClick={onTutorial}>
              Pokaż samouczek
            </button>
          </div>
        </section>
      </div>
      {creatingKey && <NewKeyForm replaces={info.hasRecoveryKey} unknown={creatingKey === 'unknown'} onClose={() => setCreatingKey(null)} />}
      {settingPassword && <SetPasswordForm onClose={() => setSettingPassword(false)} />}
      {addingMarketKey && <MarketKeyForm onClose={() => setAddingMarketKey(false)} />}
      {editing && <PersonForm {...(editing !== 'new' && { person: editing })} onClose={() => setEditing(null)} />}
    </div>
  );
}
