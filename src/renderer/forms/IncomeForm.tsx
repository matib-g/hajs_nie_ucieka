import type { Income } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { INCOME_NAMES, toInput } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export function IncomeForm({ income, onClose }: { income?: Income; onClose(): void }) {
  const { data, today } = useStore();
  const form = useForm({
    name: income?.name ?? '',
    kind: income?.kind ?? ('employment' as Income['kind']),
    person: income?.personId ?? data.person[0]!.id,
    monthly: income ? toInput(income.monthly) : '',
    from: income?.from ?? `${today.slice(0, 4)}-01-01`,
    to: income?.to ?? '',
  });
  return (
    <FormDialog
      title={income ? 'Edytuj dochód' : 'Dodaj dochód'}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = income?.id ?? newId();
          const to = form.values.to ? read.date('to') : null;
          const entity: Income = {
            id,
            name: read.text('name'),
            kind: form.values.kind,
            personId: form.values.person,
            monthly: read.money('monthly', { zero: true }),
            from: read.date('from'),
            to,
          };
          if (to && to < entity.from) read.fail('to', 'Koniec musi być po początku.');
          return [{ type: 'income' as const, id, data: entity }];
        })
      }
      remove={income && { label: 'Usuń dochód', confirm: 'Na pewno usunąć?', mutations: () => [{ type: 'income', id: income.id, data: null }] }}
    >
      <div className="fields">
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
        <SelectField label="Osoba" {...form.bind('person')} options={data.person.map((person) => ({ value: person.id, label: person.name }))} />
      </div>
      <div className="fields">
        <SelectField
          label="Rodzaj"
          className="wide"
          hint="Działalność gospodarcza dojdzie w kolejnej wersji."
          {...form.bind('kind')}
          options={(Object.keys(INCOME_NAMES) as Income['kind'][]).map((value) => ({ value, label: INCOME_NAMES[value] }))}
        />
        <TextField label="Kwota miesięcznie" type="money" {...form.bind('monthly')} />
      </div>
      <div className="fields">
        <TextField label="Od kiedy" type="date" {...form.bind('from')} />
        <TextField label="Do kiedy" type="date" hint="Zostaw puste, jeśli trwa." {...form.bind('to')} />
      </div>
    </FormDialog>
  );
}
