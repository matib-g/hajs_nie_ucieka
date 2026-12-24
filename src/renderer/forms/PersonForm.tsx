import type { Person } from '../../core/model';
import { TextField } from '../components/ui';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export function PersonForm({ person, onClose }: { person?: Person; onClose(): void }) {
  const { data } = useStore();
  const form = useForm({ name: person?.name ?? '' });
  const used =
    person &&
    (data.asset.some((item) => item.personId === person.id) ||
      data.income.some((item) => item.personId === person.id) ||
      [...data.contribution, ...data.zeroTax, ...data.deduction].some((item) => item.personId === person.id) ||
      data.child.some((child) => child.parentIds.includes(person.id)));
  return (
    <FormDialog
      title={person ? 'Edytuj osobę' : 'Dodaj osobę'}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = person?.id ?? newId();
          return [{ type: 'person' as const, id, data: { id, name: read.text('name') } }];
        })
      }
      remove={person && !used ? { label: 'Usuń', confirm: 'Na pewno usunąć?', mutations: () => [{ type: 'person', id: person.id, data: null }] } : undefined}
    >
      <TextField label="Imię" autoFocus {...(used && { hint: 'Tej osoby nie można usunąć, bo ma swoje aktywa, dochody, wpłaty albo ulgi.' })} {...form.bind('name')} />
    </FormDialog>
  );
}
