import type { Contribution } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export function ContributionForm({ onClose }: { onClose(): void }) {
  const { data, today } = useStore();
  const form = useForm({ person: data.person[0]!.id, account: 'IKE' as Contribution['account'], date: today, amount: '' });
  return (
    <FormDialog
      title="Zapisz wpłatę"
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = newId();
          const { person: personId, account } = form.values;
          return [{ type: 'contribution' as const, id, data: { id, personId, account, date: read.date('date'), amount: read.money('amount') } }];
        })
      }
    >
      <div className="fields">
        <SelectField label="Osoba" {...form.bind('person')} options={data.person.map((person) => ({ value: person.id, label: person.name }))} />
        <SelectField
          label="Konto"
          {...form.bind('account')}
          options={[
            { value: 'IKE', label: 'IKE' },
            { value: 'IKZE', label: 'IKZE' },
          ]}
        />
      </div>
      <div className="fields">
        <TextField label="Data" type="date" {...form.bind('date')} />
        <TextField label="Kwota" type="money" autoFocus {...form.bind('amount')} />
      </div>
    </FormDialog>
  );
}
