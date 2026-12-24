import { useState } from 'react';
import { splitExpense } from '../../core/expenses';
import { EXPENSE_CATEGORIES, type Expense, type Mutation } from '../../core/model';
import { SelectField, Switch, TextField } from '../components/ui';
import { CATEGORY_NAMES, toInput } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

/** Instalments come from the debts screen, but the category stays for debts tracked elsewhere. */
export const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((value) => ({ value, label: CATEGORY_NAMES[value] }));

export const REPEAT_OPTIONS: { value: '0' | '1' | '3' | '12'; label: string }[] = [
  { value: '0', label: 'Jednorazowo' },
  { value: '1', label: 'Co miesiąc' },
  { value: '3', label: 'Co kwartał' },
  { value: '12', label: 'Co rok' },
];

/** Without an expense it adds a bill that comes back every month. */
export function ExpenseForm({ expense, onClose }: { expense?: Expense; onClose(): void }) {
  const { today, data } = useStore();
  const hasHistory = expense !== undefined && expense.every !== 0 && expense.date <= today;
  const [fromNow, setFromNow] = useState(hasHistory);
  const form = useForm({
    name: expense?.name ?? '',
    category: (expense?.category ?? 'home') as string,
    amount: expense ? toInput(expense.amount) : '',
    date: expense?.date ?? today,
    every: String(expense?.every ?? 1) as (typeof REPEAT_OPTIONS)[number]['value'],
  });
  return (
    <FormDialog
      title={expense ? 'Edytuj wydatek' : 'Dodaj stały wydatek'}
      onClose={onClose}
      build={() =>
        form.read((read): Mutation[] => {
          const next: Expense = {
            id: expense?.id ?? newId(),
            until: expense?.until ?? null,
            name: read.text('name'),
            category: form.values.category as Expense['category'],
            amount: read.money('amount'),
            date: read.date('date'),
            day: expense && form.values.date === expense.date ? expense.day : null,
            every: Number(form.values.every) as Expense['every'],
          };
          const saved = expense && hasHistory && fromNow ? splitExpense(expense, next, today, newId()) : [next];
          return saved.map((data) => ({ type: 'expense', id: data.id, data }));
        })
      }
      remove={
        expense && {
          label: 'Usuń wydatek',
          confirm: expense.every ? 'Na pewno usunąć razem z historią?' : 'Na pewno usunąć?',
          mutations: () => [
            { type: 'expense', id: expense.id, data: null },
            ...data.paymentMark
              .filter((mark) => mark.sourceId === expense.id)
              .map((mark): Mutation => ({ type: 'paymentMark', id: mark.id, data: null })),
          ],
        }
      }
    >
      <div className="fields">
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
        <SelectField label="Kategoria" {...form.bind('category')} options={CATEGORY_OPTIONS} />
      </div>
      <div className="fields">
        <TextField label="Kwota" type="money" {...form.bind('amount')} />
        {!(hasHistory && fromNow) && (
          <>
            <TextField label={!expense ? 'Najbliższa płatność' : expense.every ? 'Pierwsza data' : 'Data'} type="date" {...form.bind('date')} />
            <SelectField label="Powtarzanie" {...form.bind('every')} options={REPEAT_OPTIONS} />
          </>
        )}
      </div>
      {hasHistory && (
        <div>
          <Switch on={fromNow} label="Zmień od następnego razu, historia zostaje" onChange={setFromNow} />
        </div>
      )}
    </FormDialog>
  );
}
