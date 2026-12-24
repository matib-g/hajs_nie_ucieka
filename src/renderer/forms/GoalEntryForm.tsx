import { signed } from '../../core/goals';
import type { Goal, GoalEntry } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { toInput, zlGr } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export const ENTRY_NAMES: Record<GoalEntry['kind'], string> = { deposit: 'Wpłata', withdrawal: 'Wypłata' };

export function GoalEntryForm({ goal, entry, hint, onClose }: { goal: Goal; entry?: GoalEntry | undefined; hint?: string | undefined; onClose(): void }) {
  const { data, today } = useStore();
  const form = useForm({
    kind: entry?.kind ?? ('deposit' as GoalEntry['kind']),
    date: entry?.date ?? today,
    amount: entry ? toInput(entry.amount) : '',
  });
  const others = data.goalEntry.filter((item) => item.goalId === goal.id && item.id !== entry?.id).reduce((sum, item) => sum + signed(item), 0);

  return (
    <FormDialog
      title={entry ? 'Edytuj wpis' : `${goal.name}: nowy wpis`}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = entry?.id ?? newId();
          const date = read.date('date');
          if (date > today) read.fail('date', 'Data nie może być z przyszłości.');
          const data: GoalEntry = { id, goalId: goal.id, date, kind: form.values.kind, amount: read.money('amount') };
          if (data.kind === 'withdrawal' && data.amount > others) read.fail('amount', `Na tym celu jest ${zlGr(Math.max(0, others))}.`);
          return [{ type: 'goalEntry' as const, id, data }];
        })
      }
      remove={entry && { label: 'Usuń wpis', confirm: 'Na pewno usunąć?', mutations: () => [{ type: 'goalEntry', id: entry.id, data: null }] }}
    >
      <div className="fields">
        <SelectField
          label="Co się stało"
          {...form.bind('kind')}
          options={[
            { value: 'deposit', label: ENTRY_NAMES.deposit },
            { value: 'withdrawal', label: ENTRY_NAMES.withdrawal },
          ]}
        />
        <TextField label="Data" type="date" {...form.bind('date')} />
        <TextField label="Kwota" type="money" autoFocus {...(hint && { hint })} {...form.bind('amount')} />
      </div>
      <p className="small muted">To nie przelew. Zapisujesz, ile z pieniędzy na kontach jest na ten cel.</p>
    </FormDialog>
  );
}
