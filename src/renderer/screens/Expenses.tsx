import { useMemo, useState } from 'react';
import { addMonths, monthOf, yearOf } from '../../core/dates';
import { byCategory, endExpense, markId, nextDate, recentAverage, summariseMonths, type Occurrence } from '../../core/expenses';
import { instalmentsOf } from '../../core/loans';
import type { Expense } from '../../core/model';
import { activeIn, calculateTax } from '../../core/tax';
import { taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { Hero, Stats } from '../components/Hero';
import { Icon } from '../components/icons';
import { SelectField, TextField } from '../components/ui';
import { CATEGORY_OPTIONS, ExpenseForm, REPEAT_OPTIONS } from '../forms/ExpenseForm';
import { useForm } from '../forms/useForm';
import { CATEGORY_NAMES, dayMonth, longDate, monthName, monthYear, REPEAT_NAMES, zl, zlGr } from '../format';
import { newId, useStore } from '../store';
import { taxSettings } from './Income';

const WINDOW = 12;

function AddExpense({ onAdded }: { onAdded(expense: Expense): void }) {
  const { today, put } = useStore();
  const [message, setMessage] = useState('');
  const form = useForm({
    name: '',
    category: 'food' as Expense['category'],
    amount: '',
    date: today,
    every: '0' as (typeof REPEAT_OPTIONS)[number]['value'],
  });
  const add = async () => {
    const expense = form.read(
      (read): Expense => ({
        id: newId(),
        name: read.text('name'),
        category: form.values.category,
        amount: read.money('amount'),
        date: read.date('date'),
        day: null,
        every: Number(form.values.every) as Expense['every'],
        until: null,
      }),
    );
    if (!expense) return setMessage('');
    if (!(await put('expense', expense))) return setMessage('Nie udało się zapisać. Spróbuj jeszcze raz.');
    form.set('name', '');
    form.set('amount', '');
    setMessage(expense.date > today ? 'Zaplanowane. Grosik już odkłada.' : 'Zapisane. Grosik macha na pożegnanie.');
    onAdded(expense);
  };
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="serif">Dodaj wydatek</h2>
        <div className="small muted">Data z przyszłości oznacza plan, a do dziś zapłacony wydatek.</div>
      </div>
      <form
        className="fields"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <TextField label="Nazwa" className="wide" {...form.bind('name')} />
        <SelectField label="Kategoria" {...form.bind('category')} options={CATEGORY_OPTIONS} />
        <TextField label="Kwota" type="money" {...form.bind('amount')} />
        <TextField label="Data" type="date" {...form.bind('date')} />
        <SelectField label="Powtarzanie" {...form.bind('every')} options={REPEAT_OPTIONS} />
        <div className="form-end">
          <button className="button">Zapisz</button>
        </div>
      </form>
      <div className="message" aria-live="polite" style={{ marginTop: 10 }}>
        {message}
      </div>
    </section>
  );
}

function PaidButton({ item, onToggle }: { item: Occurrence; onToggle(): void }) {
  return (
    <button type="button" className="icon-button" aria-pressed={item.paid} aria-label={`${item.name}, zapłacone`} onClick={onToggle}>
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10.5" fill={item.paid ? '#f4bb35' : 'transparent'} stroke={item.paid ? '#c98a12' : 'var(--mut)'} strokeWidth="1.6" />
        {item.paid && <path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#3a2500" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    </button>
  );
}

export function Expenses({ navigate }: { navigate: Navigate }) {
  const { data, today, put } = useStore();
  const [month, setMonth] = useState(monthOf(today));
  const [first, setFirst] = useState(() => addMonths(monthOf(today), -5));
  const [editing, setEditing] = useState<Expense | null>(null);

  const months = useMemo(() => summariseMonths(data, Array.from({ length: WINDOW }, (_, index) => addMonths(first, index)), today), [data, first, today]);
  const current = useMemo(() => months.find((item) => item.month === month) ?? summariseMonths(data, [month], today)[0]!, [months, data, month, today]);
  const average = useMemo(() => recentAverage(data, today), [data, today]);
  const netIncome = useMemo(() => {
    const rules = taxRules(yearOf(month));
    if (!rules || !data.income.some((income) => activeIn(income, month))) return null;
    const { joint, deductIkze } = taxSettings(data);
    const tax = calculateTax({ people: data.person, incomes: data.income, contributions: data.contribution, rules, joint, deductIkze });
    return tax.net / 12;
  }, [data, month]);

  const top = Math.max(1, ...months.map((item) => item.total));
  const difference = average === null ? null : current.total - average;
  const left = netIncome === null ? null : netIncome - current.total;
  const categories = byCategory(current.occurrences);
  const recurring = [
    ...data.liability.flatMap((liability) => {
      const next = instalmentsOf(liability).find((row) => row.date > today);
      return next ? [{ id: liability.id, name: liability.name, amount: next.payment, next: next.date, every: 1 as const, expense: null }] : [];
    }),
    ...data.expense.flatMap((expense) => {
      const next = expense.every ? nextDate(expense, today) : null;
      return next ? [{ id: expense.id, name: expense.name, amount: expense.amount, next, every: expense.every, expense }] : [];
    }),
  ];

  const show = (target: string) => {
    setMonth(target);
    if (target < first || target > addMonths(first, WINDOW - 1)) setFirst(addMonths(target, -5));
  };
  const open = (item: Occurrence) => {
    if (item.fromLiability) return navigate({ name: 'debt', id: item.sourceId });
    setEditing(data.expense.find((expense) => expense.id === item.sourceId) ?? null);
  };

  return (
    <div className="screen">
      <Hero pattern="expenses">
        <div aria-live="polite">
          <h1>Wydatki, {monthYear(month)}</h1>
          <div className="hero-value serif" data-testid="month-total">
            {zl(current.total)}
          </div>
          <div className="hero-note">
            {difference === null
              ? 'Średnia pojawi się po pierwszym pełnym miesiącu.'
              : Math.abs(difference) < 50
                ? 'Tyle samo co średnio w ostatnich trzech miesiącach.'
                : `O ${zl(Math.abs(difference))} ${difference > 0 ? 'więcej' : 'mniej'} niż średnio w ostatnich trzech miesiącach.`}
          </div>
          <Stats
            items={[
              { label: 'Zapłacone', value: zl(current.paid) },
              { label: 'Zaplanowane', value: zl(current.planned) },
              ...(left === null ? [] : [{ label: left >= 0 ? 'Zostaje z dochodów' : 'Brakuje do dochodów', value: zl(Math.abs(left)), note: 'średni miesięczny dochód na rękę minus wydatki' }]),
            ]}
          />
        </div>
      </Hero>

      <section className="card">
        <div className="card-head">
          <h2 className="serif">Miesiąc po miesiącu</h2>
          <div className="row">
            <div className="legend">
              <span>
                <span className="swatch" style={{ background: 'var(--accent)' }} />
                Zapłacone
              </span>
              <span>
                <span className="swatch planned" />
                Zaplanowane
              </span>
            </div>
            <div className="row" style={{ gap: 4 }}>
              <button type="button" className="icon-button" aria-label="Wcześniejsze miesiące" onClick={() => setFirst(addMonths(first, -6))}>
                <Icon name="left" size={18} />
              </button>
              <button type="button" className="icon-button" aria-label="Późniejsze miesiące" onClick={() => setFirst(addMonths(first, 6))}>
                <Icon name="right" size={18} />
              </button>
            </div>
          </div>
        </div>
        <div className="table-scroll">
          <div className="months">
            {months.map((item, index) => (
              <button type="button" key={item.month} className="month" aria-pressed={item.month === month} aria-label={`${monthYear(item.month)}, ${zl(item.total)}`} onClick={() => setMonth(item.month)}>
                <span className="strong nowrap">{zl(item.total).replace(/\u00a0zł$/, '')}</span>
                <span className="bars">
                  <span className={item.planned > 0 ? 'bar first planned' : 'bar'} style={{ height: `${(item.planned / top) * 98}%` }} />
                  <span className={item.planned > 0 ? 'bar' : 'bar first'} style={{ height: `${(item.paid / top) * 98}%` }} />
                </span>
                <span className="muted nowrap">
                  {monthName(item.month).slice(0, 3)}
                  {(index === 0 || item.month.endsWith('-01')) && ` ${item.month.slice(0, 4)}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <AddExpense onAdded={(expense) => show(monthOf(expense.date))} />

      <div className="split">
        <section className="card wide">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Lista na {monthYear(month)}
          </h2>
          {current.occurrences.length === 0 && <p className="empty">Pusto. Grosik lubi takie miesiące.</p>}
          {current.occurrences.map((item) => (
            <div className="line" key={markId(item.sourceId, item.date)}>
              <PaidButton
                item={item}
                onToggle={() => {
                  const id = markId(item.sourceId, item.date);
                  void put('paymentMark', { id, sourceId: item.sourceId, date: item.date, paid: !item.paid });
                }}
              />
              <span className="grow">
                <span className="line-title">{item.name}</span>
                <span className="line-note">
                  {dayMonth(item.date)}, {CATEGORY_NAMES[item.category].toLowerCase()}
                  {item.every > 0 && `, ${REPEAT_NAMES[item.every]}`}
                </span>
              </span>
              <strong className="nowrap">{zlGr(item.amount)}</strong>
              <button type="button" className="icon-button" aria-label={item.fromLiability ? `Otwórz: ${item.name}` : `Edytuj: ${item.name}`} onClick={() => open(item)}>
                <Icon name={item.fromLiability ? 'right' : 'pencil'} size={16} />
              </button>
            </div>
          ))}
        </section>
        <div className="narrow stack">
          {categories.length > 0 && (
            <section className="card">
              <h2 className="serif" style={{ marginBottom: 14 }}>
                Na co idzie
              </h2>
              {categories.map((item) => (
                <div key={item.category} style={{ marginBottom: 14 }}>
                  <div className="row between" style={{ flexWrap: 'nowrap', marginBottom: 5 }}>
                    <span className="strong">{CATEGORY_NAMES[item.category]}</span>
                    <span>{zl(item.total)}</span>
                  </div>
                  <div className="meter">
                    <div style={{ width: `${(item.total / categories[0]!.total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </section>
          )}
          <section className="card">
            <h2 className="serif" style={{ marginBottom: 6 }}>
              Powtarza się
            </h2>
            {recurring.length === 0 && <p className="empty">Czynsz, internet, ubezpieczenie: dodaj je raz, a będą wracać same.</p>}
            {recurring.map((item) => (
              <div className="line" key={item.id}>
                <span className="grow">
                  <span className="line-title">{item.name}</span>
                  <span className="line-note">
                    {REPEAT_NAMES[item.every]}, następny {yearOf(item.next) === yearOf(today) ? dayMonth(item.next) : longDate(item.next)}
                    {!item.expense && ', z zobowiązań'}
                  </span>
                </span>
                <span className="nowrap">{zlGr(item.amount)}</span>
                {item.expense && (
                  <button type="button" className="icon-button" aria-label={`Zakończ: ${item.name}`} title="Zakończ, historia zostanie" onClick={() => void put('expense', endExpense(item.expense, today))}>
                    <Icon name="close" size={16} />
                  </button>
                )}
              </div>
            ))}
          </section>
        </div>
      </div>
      {editing && <ExpenseForm expense={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
