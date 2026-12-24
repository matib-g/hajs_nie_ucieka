import { useState } from 'react';
import { Dialog, TextField } from '../components/ui';

export function MarketKeyForm({ onSave, onClose }: { onSave(key: string): Promise<boolean>; onClose(): void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const saved = await onSave(key.trim());
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <Dialog title="Klucz EODHD" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && key.trim()) void save();
        }}
      >
        <ol className="steps">
          <li>Załóżcie darmowe konto na stronie eodhd.com.</li>
          <li>Skopiujcie stamtąd klucz, nazwany „API token”.</li>
          <li>Wklejcie go tutaj.</li>
        </ol>
        <TextField
          label="Klucz"
          autoFocus
          hint="Klucz zostaje na tym komputerze, więc na każdym wpisuje się go osobno. Darmowy plan EODHD jest przeznaczony dla jednej osoby."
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
        </div>
      </form>
    </Dialog>
  );
}
