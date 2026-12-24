import { useMemo, useRef, useState } from 'react';
import { monthOf } from '../../core/dates';
import { demoStatement } from '../../core/demoStatement';
import { planImport, toExpense, type Proposal } from '../../core/import/plan';
import { detectLayout, readOperations, type Columns, type Layout, type Reading } from '../../core/import/statement';
import { readTable, StatementFileError, type FileProblem, type Table } from '../../core/import/table';
import type { Expense, Mutation } from '../../core/model';
import type { Navigate } from '../App';
import { GrosikFace } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { BackButton, CoinCheck, Segmented, SelectField } from '../components/ui';
import { CATEGORY_OPTIONS } from '../forms/ExpenseForm';
import { dayMonth, longDate, monthYear, plural, zl, zlGr } from '../format';
import { useStore } from '../store';

const MAX_SIZE = 20_000_000;
/** The main process accepts at most this many entries in one save. */
const BATCH = 5000;

const PROBLEMS: Record<FileProblem | 'large', string> = {
  pdf: 'To jest PDF, a z niego nie odczytam operacji. Pobierz w banku historię konta jako CSV albo XLSX.',
  xls: 'To stary format Excela. Pobierz w banku historię konta jako CSV albo XLSX.',
  empty: 'Ten plik jest pusty. Wybierz w banku dłuższy okres i pobierz historię jeszcze raz.',
  unknown: 'Nie umiem odczytać tego pliku. Pobierz w banku historię konta jako CSV albo XLSX.',
  large: 'Ten plik ma ponad 20 MB. Pobierz historię za krótszy okres.',
};

interface Statement {
  fileName: string;
  table: Table;
  layout: Layout;
}

interface Done {
  ids: string[];
  total: number;
  /** Month of the newest expense. */
  month: string;
}

const expenses = (count: number) => plural(count, 'wydatek', 'wydatki', 'wydatków');

function PickFile({ onRead }: { onRead(statement: Statement): void }) {
  const { phase, data, today } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);

  const read = async (fileName: string, load: () => Promise<Uint8Array>) => {
    setProblem(null);
    try {
      const table = await readTable(await load());
      onRead({ fileName, table, layout: detectLayout(table) });
    } catch (error) {
      setProblem(error instanceof StatementFileError ? error.problem : 'unknown');
    }
  };
  const readFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_SIZE) return setProblem('large');
    void read(file.name, async () => new Uint8Array(await file.arrayBuffer()));
  };

  return (
    <section
      className={over ? 'card drop over' : 'card drop'}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        readFile(event.dataTransfer.files[0]);
      }}
    >
      <span className={over ? 'grosik racing' : 'grosik'}>
        <GrosikFace />
      </span>
      <h2 className="serif">{over ? 'Rzucaj, Grosik łapie!' : 'Upuść tu plik z banku'}</h2>
      <p className="muted">
        W bankowości internetowej otwórz historię konta i pobierz ją jako CSV, a z BNP Paribas jako XLSX. Plik zostaje na tym komputerze.
      </p>
      <input
        ref={input}
        type="file"
        accept=".csv,.txt,.xlsx"
        hidden
        aria-label="Plik z banku"
        onChange={(event) => {
          readFile(event.target.files?.[0]);
          // Lets the same file be chosen again.
          event.target.value = '';
        }}
      />
      <div className="row">
        <button type="button" className="button" onClick={() => input.current!.click()}>
          Wybierz plik
        </button>
        {phase === 'demo' && (
          <button type="button" className="button quiet" onClick={() => void read('zmyślony wyciąg', () => Promise.resolve(demoStatement(data, today)))}>
            Użyj zmyślonego wyciągu
          </button>
        )}
      </div>
      {problem && (
        <div className="message error" role="alert">
          {PROBLEMS[problem]}
        </div>
      )}
    </section>
  );
}

const COLUMN_FIELDS: { key: keyof Columns; label: string; required?: boolean }[] = [
  { key: 'date', label: 'Data', required: true },
  { key: 'amount', label: 'Kwota', required: true },
  { key: 'payee', label: 'Sprzedawca lub odbiorca' },
  { key: 'title', label: 'Opis' },
];

function ColumnPicker({ table, layout, onChange }: { table: Table; layout: Layout; onChange(layout: Layout): void }) {
  const names = table[layout.header] ?? [];
  const rows = table.slice(layout.header + 1, layout.header + 5);
  const width = Math.max(names.length, ...rows.map((row) => row.length));
  const columns = Array.from({ length: width }, (_, index) => ({ value: String(index), label: names[index] || `Kolumna ${index + 1}` }));
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="serif">Kolumny w pliku</h2>
        <div className="small muted">Sprawdź, czy dobrze je czytam. Podgląd niżej zmieni się od razu.</div>
      </div>
      <div className="fields">
        {COLUMN_FIELDS.map(({ key, label, required }) => (
          <SelectField
            key={key}
            label={label}
            value={layout.columns[key] === null ? '' : String(layout.columns[key])}
            options={[...(required && layout.columns[key] !== null ? [] : [{ value: '', label: required ? 'Wybierz' : 'Brak' }]), ...columns]}
            onChange={(value) => onChange({ ...layout, columns: { ...layout.columns, [key]: value === '' ? null : Number(value) } })}
          />
        ))}
      </div>
      <div className="row" style={{ margin: '16px 0' }}>
        <span className="strong">Wydatkiem jest</span>
        <Segmented
          label="Wydatkiem jest"
          value={layout.spending}
          options={[
            { value: 'negative', label: 'Kwota z minusem' },
            { value: 'all', label: 'Każda kwota w kolumnie' },
          ]}
          onChange={(spending) => onChange({ ...layout, spending })}
        />
      </div>
      <div className="table-scroll">
        <table className="table sample">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.value}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {columns.map((column) => (
                  <td key={column.value}>{row[Number(column.value)]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function skippedText({ income, foreign, unfinished, unreadable }: Reading['skipped'], known: number): string {
  return [
    known && `${expenses(known)} z wcześniejszego importu`,
    income && plural(income, 'wpływ', 'wpływy', 'wpływów'),
    foreign && `${plural(foreign, 'operacja', 'operacje', 'operacji')} w innej walucie`,
    unfinished && `${plural(unfinished, 'niezakończona operacja', 'niezakończone operacje', 'niezakończonych operacji')}`,
    unreadable && plural(unreadable, 'nieczytelny wiersz', 'nieczytelne wiersze', 'nieczytelnych wierszy'),
  ]
    .filter(Boolean)
    .join(', ');
}

function ProposalList(props: {
  title: string;
  note: string;
  items: Proposal[];
  isChosen(item: Proposal): boolean;
  categoryOf(item: Proposal): Expense['category'];
  onToggle(item: Proposal): void;
  onCategory(item: Proposal, category: Expense['category']): void;
}) {
  if (props.items.length === 0) return null;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="serif">{props.title}</h2>
        <div className="small muted">{props.note}</div>
      </div>
      {props.items.map((item) => {
        const chosen = props.isChosen(item);
        const reason = item.repeats
          ? `Masz już: ${item.repeats.name}, ${dayMonth(item.repeats.date)}, ${zlGr(item.repeats.amount)}`
          : item.status === 'own'
            ? 'Wygląda na przelew między Waszymi kontami'
            : item.status === 'tax' && 'Składki i podatki są już odjęte od Waszych dochodów';
        return (
          <div className={chosen ? 'line proposal' : 'line proposal left-out'} key={item.id}>
            <CoinCheck on={chosen} label={`Dodaj: ${item.name}, ${zlGr(item.amount)}`} onToggle={() => props.onToggle(item)} />
            <span className="grow">
              <span className="line-title">{item.name}</span>
              <span className="line-note" title={item.note}>
                {dayMonth(item.date)}, {reason || item.note}
              </span>
            </span>
            <select
              className="control"
              aria-label={`Kategoria: ${item.name}`}
              value={props.categoryOf(item)}
              onChange={(event) => props.onCategory(item, event.target.value as Expense['category'])}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <strong className="nowrap amount">{zlGr(item.amount)}</strong>
          </div>
        );
      })}
    </section>
  );
}

function Review({ statement, onLayout, onDone, onCancel }: { statement: Statement; onLayout(layout: Layout): void; onDone(done: Done): void; onCancel(): void }) {
  const { data, today, save } = useStore();
  const { table, layout, fileName } = statement;
  const [showColumns, setShowColumns] = useState(!layout.sure);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [categories, setCategories] = useState<Record<string, Expense['category']>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const reading = useMemo(() => readOperations(table, layout), [table, layout]);
  const { proposals, known } = useMemo(() => planImport(reading.operations, data, today), [reading, data, today]);

  const isChosen = (item: Proposal) => ticks[item.id] ?? item.status === 'new';
  const categoryOf = (item: Proposal) => categories[item.merchant] ?? item.category;
  const chosen = proposals.filter(isChosen);
  const total = chosen.reduce((sum, item) => sum + item.amount, 0);
  const skipped = skippedText(reading.skipped, known);
  const newest = chosen[0]?.date;
  const oldest = chosen.at(-1)?.date;

  const add = async () => {
    setBusy(true);
    setFailed(false);
    const mutations = chosen.map((item): Mutation => ({ type: 'expense', id: item.id, data: toExpense(item, categoryOf(item)) }));
    let ok = true;
    // A batch that was saved before a failure is recognised on the next try.
    for (let start = 0; ok && start < mutations.length; start += BATCH) ok = await save(mutations.slice(start, start + BATCH));
    setBusy(false);
    if (!ok) return setFailed(true);
    onDone({ ids: chosen.map((item) => item.id), total, month: monthOf(chosen[0]!.date) });
  };

  const list = {
    isChosen,
    categoryOf,
    onToggle: (item: Proposal) => setTicks((current) => ({ ...current, [item.id]: !isChosen(item) })),
    onCategory: (item: Proposal, category: Expense['category']) => setCategories((current) => ({ ...current, [item.merchant]: category })),
  };

  return (
    <>
      <Hero pattern="expenses">
        <h1>Do dodania z pliku: {fileName}</h1>
        <div className="hero-value serif" data-testid="import-total">
          {zl(total)}
        </div>
        <div className="hero-note">
          {newest && oldest
            ? `${expenses(chosen.length)}, ${newest === oldest ? longDate(newest) : `od ${longDate(oldest)} do ${longDate(newest)}`}`
            : 'Nic nie jest zaznaczone.'}
        </div>
        {skipped && <div style={{ marginTop: 14 }}>Pominięte: {skipped}.</div>}
      </Hero>

      {showColumns && <ColumnPicker table={table} layout={layout} onChange={onLayout} />}
      {proposals.length === 0 && (
        <section className="card">
          <p className="empty">
            {known > 0
              ? 'Wszystkie wydatki z tego pliku już są w aplikacji. Grosik ma wolne.'
              : 'Nie widzę w tym pliku żadnego wydatku. Sprawdź, czy dobrze czytam kolumny.'}
          </p>
        </section>
      )}

      <ProposalList {...list} title="Wybierz kategorię" note="Tych nazw jeszcze nie znam. Następnym razem zapamiętam Wasz wybór." items={proposals.filter((item) => item.status === 'new' && !item.recognised)} />
      <ProposalList {...list} title="Rozpoznane" note="Zmiana kategorii obejmuje wszystkie wydatki o tej samej nazwie." items={proposals.filter((item) => item.status === 'new' && item.recognised)} />
      <ProposalList {...list} title="Raczej nie dodawaj" note="Te już pewnie masz albo to nie są wydatki. Zaznacz, jeśli się mylę." items={proposals.filter((item) => item.status !== 'new')} />

      <div className="import-bar">
        <button type="button" className="button" disabled={busy || chosen.length === 0} onClick={() => void add()}>
          Dodaj {expenses(chosen.length)}
        </button>
        <button type="button" className="button quiet" onClick={onCancel}>
          Inny plik
        </button>
        {!showColumns && (
          <button type="button" className="button quiet" onClick={() => setShowColumns(true)}>
            Zmień kolumny
          </button>
        )}
        {failed && (
          <span className="message error" role="alert">
            Nie udało się zapisać wszystkiego. Spróbuj jeszcze raz, nic się nie podwoi.
          </span>
        )}
      </div>
    </>
  );
}

function Saved({ done, navigate, onAgain }: { done: Done; navigate: Navigate; onAgain(): void }) {
  const { save } = useStore();
  const [state, setState] = useState<'saved' | 'busy' | 'undone' | 'failed'>('saved');
  const undo = async () => {
    setState('busy');
    let ok = true;
    for (let start = 0; ok && start < done.ids.length; start += BATCH) {
      ok = await save(done.ids.slice(start, start + BATCH).map((id): Mutation => ({ type: 'expense', id, data: null })));
    }
    setState(ok ? 'undone' : 'failed');
  };
  return (
    <section className="card drop" aria-live="polite">
      <span className={state === 'undone' ? 'grosik' : 'grosik hopping'}>
        <GrosikFace />
      </span>
      <h2 className="serif">{state === 'undone' ? 'Import cofnięty' : `Dodane: ${expenses(done.ids.length)}`}</h2>
      <p className="muted">
        {state === 'undone' ? 'Wydatki z tego pliku zniknęły z aplikacji. Możesz wczytać go jeszcze raz.' : `Razem ${zlGr(done.total)}. Grosik nie musiał nic przepisywać.`}
      </p>
      <div className="row">
        {state !== 'undone' && (
          <button type="button" className="button" onClick={() => navigate({ name: 'expenses', month: done.month })}>
            Zobacz: {monthYear(done.month)}
          </button>
        )}
        <button type="button" className={state === 'undone' ? 'button' : 'button quiet'} onClick={onAgain}>
          Wczytaj kolejny plik
        </button>
        {state !== 'undone' && (
          <button type="button" className="button danger" disabled={state === 'busy'} onClick={() => void undo()}>
            Cofnij import
          </button>
        )}
      </div>
      {state === 'failed' && (
        <div className="message error" role="alert">
          Nie udało się cofnąć wszystkiego. Spróbuj jeszcze raz.
        </div>
      )}
    </section>
  );
}

export function BankImport({ navigate }: { navigate: Navigate }) {
  const [statement, setStatement] = useState<Statement | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const restart = () => {
    setStatement(null);
    setDone(null);
    void scrollTo(0, 0);
  };
  return (
    <div className="screen">
      <BackButton onClick={() => navigate({ name: 'expenses' })}>Wydatki</BackButton>
      {done ? (
        <Saved done={done} navigate={navigate} onAgain={restart} />
      ) : statement ? (
        <Review
          statement={statement}
          onLayout={(layout) => setStatement({ ...statement, layout })}
          onDone={(result) => {
            setDone(result);
            void scrollTo(0, 0);
          }}
          onCancel={restart}
        />
      ) : (
        <PickFile onRead={setStatement} />
      )}
    </div>
  );
}
