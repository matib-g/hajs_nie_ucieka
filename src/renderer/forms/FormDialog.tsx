import { useState, type ReactNode } from 'react';
import type { Mutation } from '../../core/model';
import { Dialog } from '../components/ui';
import { useStore } from '../store';

/** A dialog that saves what `build` returns and closes only when saving worked. */
export function FormDialog(props: {
  title: string;
  submit?: string;
  build(): Mutation[] | null;
  /** Shown as a second button that needs a confirming click. */
  remove?: { label: string; confirm: string; mutations(): Mutation[] } | undefined;
  onClose(): void;
  onSaved?(): void;
  onRemoved?(): void;
  children: ReactNode;
}) {
  const { save } = useStore();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const run = async (mutations: Mutation[], after?: () => void) => {
    setBusy(true);
    setFailed(false);
    const ok = await save(mutations);
    setBusy(false);
    if (!ok) return setFailed(true);
    props.onClose();
    after?.();
  };

  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const mutations = props.build();
          if (mutations && !busy) void run(mutations, props.onSaved);
        }}
      >
        {props.children}
        {failed && <div className="message error" role="alert">Nie udało się zapisać. Nic nie zginęło, spróbuj jeszcze raz.</div>}
        <div className="row">
          <button className="button" disabled={busy}>
            {props.submit ?? 'Zapisz'}
          </button>
          <button type="button" className="button quiet" onClick={props.onClose}>
            Anuluj
          </button>
          {props.remove && (
            <button
              type="button"
              className="button danger"
              disabled={busy}
              onClick={() => (confirming ? void run(props.remove!.mutations(), props.onRemoved) : setConfirming(true))}
            >
              {confirming ? props.remove.confirm : props.remove.label}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
