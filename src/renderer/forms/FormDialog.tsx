import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Mutation } from '../../core/model';
import { GrosikFace } from '../components/Grosik';
import { Dialog } from '../components/ui';
import { useStore } from '../store';

/** What Grosik says about the whole form, and about single fields by their names. */
export interface Tips {
  form: string;
  fields: Record<string, string>;
}

/** Set by the guide. Forms opened elsewhere have no tips. */
export const FormTips = createContext<Tips | null>(null);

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
  const tips = use(FormTips);
  const [field, setField] = useState('');
  // The dialog focuses its first field while opening. Grosik still has to introduce the whole form then.
  const ready = useRef(false);
  useEffect(() => {
    ready.current = true;
  }, []);
  const follow = (event: { target: EventTarget }) => {
    if (ready.current) setField((event.target as Element).getAttribute('name') ?? '');
  };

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
        onFocus={follow}
        onInput={follow}
        onSubmit={(event) => {
          event.preventDefault();
          const mutations = props.build();
          if (mutations && !busy) void run(mutations, props.onSaved);
        }}
      >
        {tips && (
          <div className="form-tip" aria-live="polite">
            <div className="grosik">
              <GrosikFace />
            </div>
            <div className="bubble" key={tips.fields[field] ?? tips.form}>
              {tips.fields[field] ?? tips.form}
            </div>
          </div>
        )}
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
