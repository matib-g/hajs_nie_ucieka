import { useState } from 'react';
import { Dialog, TextField } from '../components/ui';
import { useStore } from '../store';

export function MarketKeyForm({ onClose }: { onClose(): void }) {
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
