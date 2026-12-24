import { useMemo, useState } from 'react';
import { addMonths, fullMonths, monthOf } from '../../core/dates';
import { forecastMonths } from '../../core/forecast';
import { summariseGoals, type GoalProgress } from '../../core/goals';
import type { Goal } from '../../core/model';
import type { Navigate } from '../App';
import { Hero, Stats } from '../components/Hero';
import { Jar } from '../components/Jar';
import { Position } from '../components/ui';
import { GoalEntryForm } from '../forms/GoalEntryForm';
import { GoalForm } from '../forms/GoalForm';
import { duration, longDate, monthYear, plural, zl } from '../format';
import { useStore } from '../store';

const IDEAS = ['Wakacje', 'Poduszka finansowa', 'Wkład własny', 'Remont'];

/** One sentence about the pace, shared by the list and the details. */
export function verdict({ goal, status, left, finish, pace }: GoalProgress): string {
  switch (status) {
    case 'reached':
      return 'Uzbierane! Grosik jest dumny.';
    case 'overdue':
      return `Termin minął ${longDate(goal.due!)}, brakuje ${zl(left)}.`;
    case 'on-track':
      return `Zdążycie: w tym tempie ${monthYear(finish!)}.`;
    case 'behind':
      if (finish === null) return pace! > 0 ? 'Za wolno: w tym tempie to ponad 100 lat.' : 'Za wolno: ostatnio nic nie przybywa.';
      return `Za wolno: w tym tempie ${duration(fullMonths(goal.due!, finish)) || 'niecały miesiąc'} po terminie.`;
    case 'open':
      if (finish) return `W tym tempie: ${monthYear(finish)}.`;
      return pace === null ? 'Tempo ocenię po pierwszym pełnym miesiącu.' : 'Ostatnio nic nie przybywa.';
  }
}

export const isTrouble = (item: GoalProgress) => item.status === 'behind' || item.status === 'overdue';

export const monthlyHint = (item: GoalProgress) => (item.monthly === null ? undefined : `Żeby zdążyć, potrzeba ${zl(item.monthly)} miesięcznie.`);

function GoalCard({ item, onOpen, onAdd }: { item: GoalProgress; onOpen(): void; onAdd(): void }) {
  const { goal, saved, left, monthly, percent } = item;
  return (
    <article className="card goal" data-testid="goal">
      <span className="jar">
        <Jar percent={percent} />
      </span>
      <div className="grow">
        <h2 className="serif">
          <button type="button" className="goal-open" onClick={onOpen}>
            {goal.name}
          </button>
        </h2>
        <div className="goal-saved serif">{zl(saved)}</div>
        <div className="small muted">
          z {zl(goal.target)}
          {left > 0 && `, brakuje ${zl(left)}`}
        </div>
        <div className={isTrouble(item) ? 'verdict missing' : 'verdict'}>{verdict(item)}</div>
        <div className="small muted">
          {goal.due ? `Termin: ${longDate(goal.due)}` : 'Bez terminu'}
          {monthly !== null && `, potrzeba ${zl(monthly)} miesięcznie`}
        </div>
        {goal.assetIds.length === 0 && (
          <button type="button" className="button quiet" aria-label={`Dołóż: ${goal.name}`} onClick={onAdd}>
            Dołóż
          </button>
        )}
      </div>
    </article>
  );
}

export function Goals({ navigate }: { navigate: Navigate }) {
  const { data, today } = useStore();
  const [adding, setAdding] = useState<string | null>(null);
  const [paying, setPaying] = useState<GoalProgress | null>(null);
  const goals = useMemo(() => summariseGoals(data, today), [data, today]);
  const next = useMemo(() => forecastMonths(data, [addMonths(monthOf(today), 1)], today)[0]!, [data, today]);
  const open = (goal: Goal) => navigate({ name: 'goal', id: goal.id });
  const none = goals.open.length === 0;

  return (
    <div className="screen">
      <Hero pattern="goals">
        <h1>{none ? 'Cele' : 'Odłożone na cele'}</h1>
        <div className="hero-value serif" data-testid="goals-saved">
          {none ? 'Na co odkładacie?' : zl(goals.saved)}
        </div>
        <div className="hero-note">
          {none ? 'Podaj kwotę i termin, a policzę, ile odkładać co miesiąc.' : `z ${zl(goals.target)}, ${plural(goals.open.length, 'cel', 'cele', 'celów')} w toku`}
        </div>
        {goals.monthly > 0 && (
          <Stats
            items={[
              { label: 'Potrzeba co miesiąc', value: zl(goals.monthly), note: 'żeby zdążyć z terminami' },
              ...(next.balance === null
                ? []
                : [
                    {
                      label: `${next.balance < 0 ? 'Niedobór' : 'Nadwyżka'}, ${monthYear(next.month)}`,
                      value: zl(Math.abs(next.balance)),
                      note: next.balance >= goals.monthly ? 'prognoza, na cele wystarczy' : `prognoza, na cele brakuje ${zl(goals.monthly - next.balance)}`,
                    },
                  ]),
            ]}
          />
        )}
      </Hero>

      {goals.uncovered > 0 && (
        <div className="notice">
          <span>
            Na cele zapisaliście o {zl(goals.uncovered)} więcej, niż macie na zwykłych kontach i lokatach. Sprawdź salda albo wpłaty na cele.
          </span>
        </div>
      )}

      {none ? (
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 14 }}>
            Od czego zacząć
          </h2>
          <div className="chips">
            {IDEAS.map((idea) => (
              <button type="button" key={idea} className="chip" onClick={() => setAdding(idea)}>
                {idea}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="goals">
          {goals.open.map((item) => (
            <GoalCard key={item.goal.id} item={item} onOpen={() => open(item.goal)} onAdd={() => setPaying(item)} />
          ))}
        </div>
      )}
      <button type="button" className="button" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding('')}>
        Dodaj cel
      </button>

      {goals.closed.length > 0 && (
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Zakończone
          </h2>
          {goals.closed.map(({ goal, saved }) => (
            <Position key={goal.id} icon="jar" name={goal.name} note={`zakończony ${longDate(goal.closed!)}`} value={zl(saved)} change={`z ${zl(goal.target)}`} onOpen={() => open(goal)} />
          ))}
        </section>
      )}
      {adding !== null && <GoalForm name={adding} onClose={() => setAdding(null)} />}
      {paying && <GoalEntryForm goal={paying.goal} hint={monthlyHint(paying)} onClose={() => setPaying(null)} />}
    </div>
  );
}
