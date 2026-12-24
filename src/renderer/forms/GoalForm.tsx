import { useState } from 'react';
import { goalUsing } from '../../core/goals';
import type { Goal, Mutation } from '../../core/model';
import { Segmented, Switch, TextField } from '../components/ui';
import { toInput } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export function GoalForm({ goal, name = '', onClose, onRemoved }: { goal?: Goal; name?: string; onClose(): void; onRemoved?(): void }) {
  const { data, today } = useStore();
  const [chosen, setChosen] = useState(() => (goal?.assetIds ?? []).filter((id) => data.asset.some((asset) => asset.id === id)));
  const form = useForm({
    name: goal?.name ?? name,
    target: goal ? toInput(goal.target) : '',
    due: goal?.due ?? '',
    source: (goal && goal.assetIds.length > 0 ? 'assets' : 'entries') as 'assets' | 'entries',
    saved: '',
  });
  const { source } = form.values;
  const sourceError = form.bind('source').error;

  const build = () =>
    form.read((read): Mutation[] => {
      const id = goal?.id ?? newId();
      const due = form.values.due ? read.date('due') : null;
      if (due && due < today && due !== goal?.due) read.fail('due', 'Termin nie może być z przeszłości.');
      if (source === 'assets' && chosen.length === 0) read.fail('source', 'Wybierz co najmniej jedno aktywo.');
      const entity: Goal = {
        id,
        name: read.text('name'),
        target: read.money('target'),
        due,
        assetIds: source === 'assets' ? chosen : [],
        closed: goal?.closed ?? null,
      };
      const mutations: Mutation[] = [{ type: 'goal', id, data: entity }];
      const saved = !goal && source === 'entries' && form.values.saved.trim() ? read.money('saved', { zero: true }) : 0;
      if (saved > 0) {
        const entryId = newId();
        mutations.push({ type: 'goalEntry', id: entryId, data: { id: entryId, goalId: id, date: today, kind: 'deposit', amount: saved } });
      }
      return mutations;
    });

  return (
    <FormDialog
      title={goal ? 'Edytuj cel' : 'Nowy cel'}
      build={build}
      onClose={onClose}
      {...(onRemoved && { onRemoved })}
      remove={
        goal && {
          label: 'Usuń',
          confirm: 'Na pewno usunąć razem z historią?',
          mutations: () => [
            { type: 'goal', id: goal.id, data: null },
            ...data.goalEntry.filter((entry) => entry.goalId === goal.id).map((entry): Mutation => ({ type: 'goalEntry', id: entry.id, data: null })),
          ],
        }
      }
    >
      <div className="fields">
        <TextField label="Na co odkładacie" className="full" autoFocus={!name} {...form.bind('name')} />
      </div>
      <div className="fields">
        <TextField label="Ile potrzeba" type="money" autoFocus={!!name} {...form.bind('target')} />
        <TextField label="Na kiedy" type="date" hint="Zostaw puste, jeśli się nie spieszy." {...form.bind('due')} />
      </div>
      <div className="stack" style={{ gap: 10 }}>
        <div className="small">Skąd wiadomo, ile już jest</div>
        <Segmented
          label="Skąd wiadomo, ile już jest"
          value={source}
          options={[
            { value: 'entries', label: 'Z wpłat na cel' },
            { value: 'assets', label: 'Z wartości aktywów' },
          ]}
          onChange={(value) => form.set('source', value)}
        />
        {source === 'entries' ? (
          !goal && (
            <div className="fields">
              <TextField label="Już odłożone" type="money" hint="Zostaw puste, jeśli zaczynacie od zera." {...form.bind('saved')} />
            </div>
          )
        ) : (
          <div className="asset-choice" role="group" aria-label="Aktywa celu">
            {data.asset.length === 0 && <p className="muted">Najpierw dodaj aktywo na ekranie Majątek.</p>}
            {data.asset.map((asset) => {
              const other = goalUsing(data, asset.id, goal?.id);
              return (
                <Switch
                  key={asset.id}
                  on={chosen.includes(asset.id)}
                  disabled={other !== undefined && !chosen.includes(asset.id)}
                  label={other ? `${asset.name} (liczy się do: ${other.name})` : asset.name}
                  onChange={(on) => {
                    setChosen(on ? [...chosen, asset.id] : chosen.filter((id) => id !== asset.id));
                    // Clears the error under the list.
                    form.set('source', 'assets');
                  }}
                />
              );
            })}
          </div>
        )}
        {sourceError && (
          <div className="message error" role="alert">
            {sourceError}
          </div>
        )}
      </div>
    </FormDialog>
  );
}
