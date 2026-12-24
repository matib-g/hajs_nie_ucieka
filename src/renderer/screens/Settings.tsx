import { useState } from 'react';
import type { Person } from '../../core/model';
import { Hero } from '../components/Hero';
import { Icon } from '../components/icons';
import { Dialog, TextField } from '../components/ui';
import { FormDialog } from '../forms/FormDialog';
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

function NewKeyForm({ replaces, onClose }: { replaces: boolean; onClose(): void }) {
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

function MarketKeyForm({ onClose }: { onClose(): void }) {
  const { market, setMarketKey, refreshQuotes } = useStore();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (value: string | null) => {
    setBusy(true);
    const saved = await setMarketKey(value);
    setBusy(false);
    if (!saved) return;
    onClose();
    if (value !== null) void refreshQuotes();
  };
  return (
    <Dialog title="Klucz do notowań" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && key.trim()) void save(key);
        }}
      >
        <ol className="steps">
          <li>Załóżcie darmowe konto na stronie eodhd.com.</li>
          <li>Skopiujcie stamtąd klucz, nazwany „API token”.</li>
          <li>Wklejcie go tutaj.</li>
        </ol>
        <TextField
          label="Klucz EODHD"
          autoFocus
          hint="Klucz i pobrane ceny zostają na tym komputerze, więc na każdym wpisuje się go osobno. Darmowy plan EODHD jest przeznaczony dla jednej osoby."
          value={key}
          onChange={setKey}
        />
        <div className="row">
          <button className="button" disabled={busy || key.trim() === ''}>
            Zapisz klucz
          </button>
          <button type="button" className="button quiet" onClick={onClose}>
            Anuluj
          </button>
          {market.hasKey && (
            <button type="button" className="button danger" disabled={busy} onClick={() => void save(null)}>
              Usuń klucz
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

export function Settings() {
  const { data, info, phase, unreadable, leave, market } = useStore();
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const [creatingKey, setCreatingKey] = useState(false);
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
                Pliki są zaszyfrowane hasłem, którego aplikacja nigdzie nie zapisuje.{' '}
                {info.hasRecoveryKey
                  ? 'Gdy je zapomnicie, pomoże klucz odzyskiwania z kartki.'
                  : 'Nie macie klucza odzyskiwania, więc bez hasła nikt nie odczyta danych.'}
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
            {!demo && (
              <button type="button" className={info.hasRecoveryKey ? 'button quiet' : 'button'} onClick={() => setCreatingKey(true)}>
                {info.hasRecoveryKey ? 'Nowy klucz odzyskiwania' : 'Utwórz klucz odzyskiwania'}
              </button>
            )}
            <button type="button" className="button quiet" onClick={() => void leave()}>
              {demo ? 'Wyjdź z demo' : 'Zablokuj'}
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
      </div>
      {creatingKey && <NewKeyForm replaces={info.hasRecoveryKey} onClose={() => setCreatingKey(false)} />}
      {addingMarketKey && <MarketKeyForm onClose={() => setAddingMarketKey(false)} />}
      {editing && <PersonForm {...(editing !== 'new' && { person: editing })} onClose={() => setEditing(null)} />}
    </div>
  );
}
