import { useMemo, useState } from 'react';
import { monthsBetween } from '../../core/dates';
import { assetsOf, entriesOf, goalProgress, goalUsing, savedOn, startOf } from '../../core/goals';
import type { Goal, GoalEntry } from '../../core/model';
import { assetValueOn, eventsOf, timeline } from '../../core/portfolio';
import type { Navigate } from '../App';
import { GrosikFace } from '../components/Grosik';
import { Hero, Stats } from '../components/Hero';
import { ASSET_ICONS, Icon } from '../components/icons';
import { Jar } from '../components/Jar';
import { LineChart } from '../components/LineChart';
import { BackButton, Position } from '../components/ui';
import { ENTRY_NAMES, GoalEntryForm } from '../forms/GoalEntryForm';
import { GoalForm } from '../forms/GoalForm';
import { longDate, monthYear, percent, plural, zl, zlGr } from '../format';
import { useStore } from '../store';
import { monthlyHint, verdict } from './Goals';
import { valueNote } from './Wealth';

const CHART_MONTHS = 24;

export function GoalDetail({ goal, navigate }: { goal: Goal; navigate: Navigate }) {
  const { data, today, put } = useStore();
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState<GoalEntry | 'new' | null>(null);
  const back = () => navigate({ name: 'goals' });

  // A finished goal stays as it was on its last day.
  const day = goal.closed ?? today;
  const item = useMemo(() => goalProgress(data, goal, day), [data, goal, day]);
  const points = useMemo(() => {
    const start = startOf(data, goal);
    const months = start === null ? 0 : Math.min(CHART_MONTHS, monthsBetween(start, day));
    return months < 1 ? [] : timeline(day, months).map((date) => ({ date, value: savedOn(data, goal, date) }));
  }, [data, goal, day]);
  const byEntries = goal.assetIds.length === 0;
  const entries = entriesOf(data, goal.id).reverse();
  const assets = assetsOf(data, goal);
  // Reopening must not count one asset twice.
  const taken = goal.assetIds.map((id) => goalUsing(data, id, goal.id)).find((other) => other !== undefined);
  const reached = item.status === 'reached';

  return (
    <div className="screen">
      <BackButton onClick={back}>Wszystkie cele</BackButton>
      <Hero pattern="goals">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <h1 style={{ fontSize: 22 }}>{goal.name}</h1>
            <div style={{ fontSize: 15 }}>{goal.closed ? `Zakończony ${longDate(goal.closed)}` : goal.due ? `Termin: ${longDate(goal.due)}` : 'Bez terminu'}</div>
            <div className="hero-value serif" style={{ marginTop: 14 }} data-testid="goal-saved">
              {zl(item.saved)}
            </div>
            <div className="hero-note" aria-live="polite">
              {percent(item.percent)} z {zl(goal.target)}.{!goal.closed && ` ${verdict(item)}`}
            </div>
            {!goal.closed && !reached && (
              <Stats
                items={[
                  { label: 'Brakuje', value: zl(item.left) },
                  ...(item.monthly === null ? [] : [{ label: 'Potrzeba co miesiąc', value: zl(item.monthly) }]),
                  ...(item.pace === null
                    ? []
                    : [{ label: 'Ostatnie tempo', value: zl(item.pace), note: byEntries ? 'średnio co miesiąc' : 'średnio co miesiąc, razem ze zmianą cen' }]),
                  ...(item.finish === null ? [] : [{ label: 'Koniec w tym tempie', value: monthYear(item.finish) }]),
                ]}
              />
            )}
            <div className="row" style={{ marginTop: 22, gap: 10 }}>
              <button type="button" className="hero-button" onClick={() => setEditing(true)}>
                <Icon name="pencil" size={18} />
                Edytuj
              </button>
              <button type="button" className="hero-button" disabled={goal.closed !== null && taken !== undefined} onClick={() => void put('goal', { ...goal, closed: goal.closed ? null : today })}>
                {goal.closed ? 'Otwórz ponownie' : 'Zakończ cel'}
              </button>
            </div>
            {goal.closed && taken && (
              <div className="small" style={{ marginTop: 8 }}>
                Aktywo tego celu liczy się już do celu „{taken.name}”.
              </div>
            )}
          </div>
          <div className="jar-stand" style={{ '--jar-lid': '#ffffff' } as React.CSSProperties}>
            {reached && (
              <div className="grosik hopping">
                <GrosikFace />
              </div>
            )}
            <Jar percent={item.percent} />
          </div>
        </div>
      </Hero>

      {points.length > 0 && (
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 18 }}>
            Jak rosły oszczędności
          </h2>
          <LineChart label={`${goal.name}, odłożona kwota w czasie`} points={points} />
        </section>
      )}

      {byEntries ? (
        <section className="card">
          <div className="card-head">
            <h2 className="serif">Wpłaty i wypłaty</h2>
            {!goal.closed && (
              <button type="button" className="button" onClick={() => setEntry('new')}>
                Dodaj wpis
              </button>
            )}
          </div>
          {entries.length === 0 && <p className="empty">Słoik jest pusty. Pierwsza wpłata brzęczy najgłośniej.</p>}
          {entries.map((row) => (
            <div className="line" key={row.id}>
              <span className="grow">
                <span className="line-title">{ENTRY_NAMES[row.kind]}</span>
                <span className="line-note">{longDate(row.date)}</span>
              </span>
              <strong className="nowrap">{zlGr(row.kind === 'deposit' ? row.amount : -row.amount)}</strong>
              {!goal.closed && (
                <button type="button" className="icon-button" aria-label={`Edytuj wpis z ${longDate(row.date)}`} onClick={() => setEntry(row)}>
                  <Icon name="pencil" size={16} />
                </button>
              )}
            </div>
          ))}
        </section>
      ) : (
        <section className="card">
          <div className="card-head">
            <h2 className="serif">Co się liczy do celu</h2>
            <span className="muted">{plural(assets.length, 'aktywo', 'aktywa', 'aktywów')}, wartość przed podatkiem</span>
          </div>
          {assets.length === 0 && <p className="empty">Aktywo tego celu zostało usunięte. Kliknij „Edytuj” i wybierz inne.</p>}
          {assets.map((asset) => {
            const events = eventsOf(data, asset.id);
            return (
              <Position
                key={asset.id}
                icon={ASSET_ICONS[asset.class]}
                name={asset.name}
                note={valueNote(asset, events, data, day)}
                value={zl(assetValueOn(asset, events, data.quote, day))}
                onOpen={() => navigate({ name: 'asset', id: asset.id })}
              />
            );
          })}
        </section>
      )}
      {editing && <GoalForm goal={goal} onClose={() => setEditing(false)} onRemoved={back} />}
      {entry && <GoalEntryForm goal={goal} entry={entry === 'new' ? undefined : entry} hint={monthlyHint(item)} onClose={() => setEntry(null)} />}
    </div>
  );
}
