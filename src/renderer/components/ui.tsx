import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export function Segmented<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: NoInfer<T>; label: string }[];
  onChange(value: NoInfer<T>): void;
}) {
  return (
    <div className="segmented" role="group" aria-label={props.label}>
      {props.options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === props.value} onClick={() => props.onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch(props: { on: boolean; label: string; disabled?: boolean; onChange(on: boolean): void }) {
  return (
    <button type="button" className="switch" aria-pressed={props.on} disabled={props.disabled} onClick={() => props.onChange(!props.on)}>
      <span className="track" aria-hidden="true">
        <span className="thumb" />
      </span>
      <span>{props.label}</span>
    </button>
  );
}

/** A round tick mark that looks like a coin. */
export function CoinCheck({ on, label, onToggle }: { on: boolean; label: string; onToggle(): void }) {
  return (
    <button type="button" className="icon-button" aria-pressed={on} aria-label={label} onClick={onToggle}>
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10.5" fill={on ? '#f4bb35' : 'transparent'} stroke={on ? '#c98a12' : 'var(--mut)'} strokeWidth="1.6" />
        {on && <path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#3a2500" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    </button>
  );
}

interface FieldProps {
  label: string;
  name?: string;
  value: string;
  onChange(value: string): void;
  error?: string | undefined;
  hint?: string;
  className?: string;
}

function Labelled(props: Omit<FieldProps, 'value' | 'onChange'> & { children(id: string, describedBy: string | undefined): ReactNode }) {
  const id = useId();
  const note = props.error ?? props.hint;
  return (
    <div className={`field ${props.className ?? ''}`}>
      <label htmlFor={id}>{props.label}</label>
      {props.children(id, note ? `${id}-note` : undefined)}
      {note && (
        <span id={`${id}-note`} className={props.error ? 'hint error' : 'hint'}>
          {note}
        </span>
      )}
    </div>
  );
}

export function TextField(props: FieldProps & { type?: 'text' | 'date' | 'password' | 'money'; autoFocus?: boolean; suggestions?: string[] }) {
  const { type = 'text', name, value, onChange, autoFocus, suggestions, ...rest } = props;
  return (
    <Labelled {...rest}>
      {(id, describedBy) => (
        <>
          <input
            id={id}
            list={suggestions && `${id}-list`}
            name={name}
            className="control"
            type={type === 'money' ? 'text' : type}
            inputMode={type === 'money' ? 'decimal' : undefined}
            value={value}
            autoFocus={autoFocus}
            // React only calls focus(), which does nothing in a dialog that is not open yet. The dialog looks for the attribute.
            ref={(input) => {
              if (autoFocus) input?.setAttribute('autofocus', '');
            }}
            aria-invalid={props.error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.value)}
          />
          {suggestions && (
            <datalist id={`${id}-list`}>
              {suggestions.map((text) => (
                <option key={text} value={text} />
              ))}
            </datalist>
          )}
        </>
      )}
    </Labelled>
  );
}

export function SelectField<T extends string>(props: Omit<FieldProps, 'value' | 'onChange'> & {
  value: T;
  options: { value: T; label: string }[];
  onChange(value: T): void;
}) {
  const { name, value, options, onChange, ...rest } = props;
  return (
    <Labelled {...rest}>
      {(id, describedBy) => (
        <select
          id={id}
          name={name}
          className="control"
          value={value}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value as T)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Labelled>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="row between" style={{ flexWrap: 'nowrap' }}>
        <h2 id={titleId} className="serif">
          {title}
        </h2>
        <button type="button" className="icon-button" aria-label="Zamknij" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Position(props: { icon: IconName; tint?: string; name: string; note: string; value: string; change?: string; onOpen(): void }) {
  return (
    <button type="button" className="position" onClick={props.onOpen}>
      <span className="tile" style={{ background: props.tint }}>
        <Icon name={props.icon} />
      </span>
      <span className="grow">
        <span className="line-title">{props.name}</span>
        <span className="line-note">{props.note}</span>
      </span>
      <span className="right nowrap">
        <span className="line-title">{props.value}</span>
        <span className="line-note">{props.change}</span>
      </span>
      <Icon name="right" size={18} className="arrow" />
    </button>
  );
}

export function BackButton({ children, onClick }: { children: ReactNode; onClick(): void }) {
  return (
    <button type="button" className="link" onClick={onClick}>
      <Icon name="left" size={18} />
      {children}
    </button>
  );
}
