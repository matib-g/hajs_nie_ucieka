import { useState, type ReactNode } from 'react';
import type { Contribution, EntityType } from '../../core/model';
import { balanceOn } from '../../core/loans';
import { assetResult, eventsOf, netWorthHistory } from '../../core/portfolio';
import { contributionLimit } from '../../core/retirement';
import { taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { GrosikFace } from '../components/Grosik';
import { assetIcon, Icon, INCOME_ICONS, LIABILITY_ICONS, type IconName } from '../components/icons';
import { MarketSource } from '../components/MarketSource';
import { Dialog } from '../components/ui';
import { AssetEventForm } from '../forms/AssetEventForm';
import { AssetForm } from '../forms/AssetForm';
import { ContributionForm } from '../forms/ContributionForm';
import { ExpenseForm } from '../forms/ExpenseForm';
import { FormTips, type Tips } from '../forms/FormDialog';
import { IncomeForm } from '../forms/IncomeForm';
import { LiabilityForm } from '../forms/LiabilityForm';
import { PersonForm } from '../forms/PersonForm';
import { plural, REPEAT_NAMES, zl } from '../format';
import { startYear } from '../screens/Income';
import { useStore } from '../store';
import { PRICE_TIPS, screenOf, STEP_IDS, STEPS, type GuideAction, type GuideProgress, type StepId } from './steps';

interface Entry {
  type: EntityType;
  id: string;
  name: string;
  icon: IconName;
  /** Empty for people. */
  value: string;
}

type Opened =
  | { form: 'new'; action: GuideAction }
  | { form: 'edit'; entry: Entry }
  | { form: 'price'; assetId: string }
  | { form: 'contribution'; start: Pick<Contribution, 'personId' | 'account'> }
  | { form: 'market' };

/** Everything a step is about, with today's values. */
function useEntries(): (step: (typeof STEPS)[number]) => Entry[] {
  const { data, today } = useStore();
  const describe = (type: EntityType, id: string): Omit<Entry, 'type' | 'id'> | null => {
    const asset = type === 'asset' && data.asset.find((item) => item.id === id);
    if (asset) return { name: asset.name, icon: assetIcon(asset), value: zl(assetResult(asset, eventsOf(data, id), data, today).value) };
    const debt = type === 'liability' && data.liability.find((item) => item.id === id);
    if (debt) return { name: debt.name, icon: LIABILITY_ICONS[debt.kind], value: `${zl(balanceOn(debt, today))} do spłaty` };
    const income = type === 'income' && data.income.find((item) => item.id === id);
    if (income) return { name: income.name, icon: INCOME_ICONS[income.kind], value: `${zl(income.monthly)} co miesiąc` };
    const expense = type === 'expense' && data.expense.find((item) => item.id === id);
    if (expense) return { name: expense.name, icon: 'receipt', value: `${zl(expense.amount)} ${REPEAT_NAMES[expense.every]}` };
    const person = type === 'person' && data.person.find((item) => item.id === id);
    return person ? { name: person.name, icon: 'people', value: '' } : null;
  };
  return (step) =>
    step.entries(data).flatMap(({ type, id }) => {
      const entry = describe(type, id);
      return entry ? [{ type, id, ...entry }] : [];
    });
}

/** Grosik stands at the bottom of the window and leads through everything the family can enter. */
export function Guide({ step: current, onChange, navigate }: { step: StepId; onChange(progress: GuideProgress): void; navigate: Navigate }) {
  const { data, today, market, phase } = useStore();
  const entriesOf = useEntries();
  const [opened, setOpened] = useState<Opened | null>(null);
  /** What was there before the last form opened, so that Grosik notices what is new. */
  const [known, setKnown] = useState<Set<string> | null>(null);

  const position = STEP_IDS.indexOf(current);
  const step = STEPS.find((item) => item.id === current);
  const entries = step ? entriesOf(step) : [];
  const added = known && !opened ? entries.find((entry) => !known.has(entry.id)) : undefined;

  const go = (id: StepId) => {
    setKnown(null);
    onChange({ step: id, state: 'active' });
    navigate({ name: screenOf(id) });
  };
  const move = (by: number) => go(STEP_IDS[position + by]!);
  const pause = () => onChange({ step: current, state: 'paused' });
  const finish = () => onChange({ step: 'start', state: 'over' });
  const add = (action: GuideAction) => {
    setKnown(new Set(entries.map((entry) => entry.id)));
    setOpened({ form: 'new', action });
  };
  const show = (entry: Entry) => {
    if (entry.type === 'asset') navigate({ name: 'asset', id: entry.id });
    else if (entry.type === 'liability') navigate({ name: 'debt', id: entry.id });
    else setOpened({ form: 'edit', entry });
  };

  // An income belongs to a person, so the first one may have to come first.
  const needsPerson = current === 'income' && data.person.length === 0;
  const actions = needsPerson ? STEPS[0]!.actions : (step?.actions ?? []);
  // Without a price of its own a fund or a metal is worth what was paid for it.
  const unpriced =
    added?.type === 'asset' &&
    data.asset.some((asset) => asset.id === added.id && ((asset.class === 'fund' && !asset.listing) || (asset.class === 'metal' && market.source === 'none'))) &&
    !data.assetEvent.some((event) => event.assetId === added.id && event.kind === 'price');
  // The value of an account says nothing about this year's deposits, and only they use up the limit.
  const year = startYear(today);
  const taxed = added?.type === 'asset' && !unpriced ? data.asset.find((asset) => asset.id === added.id) : undefined;
  const depositTo =
    taxed?.personId && (taxed.account === 'IKE' || taxed.account === 'IKZE') && contributionLimit(data, taxed.personId, taxed.account, taxRules(year)!).paid === 0
      ? { personId: taxed.personId, account: taxed.account }
      : null;

  let title: string;
  let text: ReactNode;
  if (current === 'start') {
    title = 'To co, wpisujemy razem?';
    text = `Przejdziemy przez ${STEPS.length} krótkich kroków. Ja pytam, co macie, i pokazuję, gdzie to wpisać. Przydadzą się aplikacja banku, umowa kredytu i rachunek maklerski.`;
  } else if (!step) {
    const any = data.asset.length > 0 || data.liability.length > 0;
    title = any ? `Gotowe! Wasz majątek netto to ${zl(netWorthHistory(data, [today])[0]!.net)}` : 'To już wszystkie kroki';
    text = 'Do pominiętych kroków wrócicie niżej. Raz w miesiącu wpiszcie nowe salda, a wykres pokaże, co się zmienia.';
  } else if (added) {
    title = added.value ? `Mam! ${added.name}: ${added.value}` : `Mam! ${added.name} jest już w portfelu`;
    text = unpriced ? 'Na razie liczę cenę z zakupu. Wpiszcie dzisiejszą, a podam aktualną wartość.' : step.more;
    if (depositTo) text = `Jest w Majątku i w zakładce IKE, IKZE, OKI. Wpłaciliście tam coś w ${year} roku? Zapiszcie to, a policzę, ile limitu zostało.`;
  } else {
    title = step.question;
    text = needsPerson ? 'Najpierw dodajcie osobę, która zarabia, bo od niej zależy podatek.' : step.text;
  }

  const hasIkeOrIkze = data.asset.some((asset) => asset.account === 'IKE' || asset.account === 'IKZE');
  const leaveTo = (name: 'import' | 'goals' | 'accounts') => {
    finish();
    navigate({ name });
  };

  return (
    <>
      <section className="guide" aria-label="Przewodnik Grosika">
        <div className={opened ? 'grosik away' : 'grosik hopping'} key={`${current} ${added?.id ?? ''}`}>
          <GrosikFace />
        </div>
        <div className="guide-body">
          <div className="row between guide-head">
            <div className="guide-progress">
              {STEPS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.name}
                  aria-label={`Krok ${index + 1}: ${item.name}`}
                  aria-current={item.id === current ? 'step' : undefined}
                  onClick={() => go(item.id)}
                >
                  <span className={index + 1 <= position ? 'coin' : 'coin empty-coin'} />
                </button>
              ))}
              {step && (
                <span className="small muted">
                  {position} z {STEPS.length}: {step.name}
                </span>
              )}
            </div>
            {step && (
              <button type="button" className="link small" onClick={pause}>
                Dokończę później
              </button>
            )}
          </div>
          <div aria-live="polite">
            <h2 className="serif">{title}</h2>
            <p>{text}</p>
          </div>
          {entries.length > 0 && (
            <div className="guide-entries" role="group" aria-label="Już wpisane">
              {entries.map((entry) => (
                <button key={entry.id} type="button" className="guide-entry" onClick={() => show(entry)}>
                  <Icon name={entry.icon} size={18} />
                  <strong>{entry.name}</strong> {entry.value}
                </button>
              ))}
            </div>
          )}
          {current === 'finish' && (
            <div className="guide-entries all" role="group" aria-label="Kroki">
              {STEPS.map((item) => {
                const count = entriesOf(item).length;
                return (
                  <button key={item.id} type="button" className="guide-entry" onClick={() => go(item.id)}>
                    <span className={count > 0 ? 'coin' : 'coin empty-coin'} />
                    <strong>{item.name}</strong> {count > 0 ? plural(count, 'wpis', 'wpisy', 'wpisów') : 'pominięte'}
                  </button>
                );
              })}
            </div>
          )}
          <div className="row guide-buttons">
            {current === 'start' && (
              <>
                <button type="button" className="button" onClick={() => move(1)}>
                  Chodźmy
                </button>
                <button type="button" className="button quiet" onClick={finish}>
                  Poradzę sobie
                </button>
              </>
            )}
            {unpriced && (
              <button type="button" className="button" onClick={() => setOpened({ form: 'price', assetId: added.id })}>
                Wpisz dzisiejszą cenę
              </button>
            )}
            {depositTo && (
              <button type="button" className="button" onClick={() => setOpened({ form: 'contribution', start: depositTo })}>
                Zapisz wpłatę na {depositTo.account}
              </button>
            )}
            {actions.map((action) => (
              <button key={action.label} type="button" className={added ? 'button quiet' : 'button'} onClick={() => add(action)}>
                <Icon name={action.icon} size={18} />
                {action.label}
              </button>
            ))}
            {current === 'funds' && !unpriced && market.source === 'none' && phase === 'open' && (
              <button type="button" className="button quiet" onClick={() => setOpened({ form: 'market' })}>
                Pobieraj ceny z internetu
              </button>
            )}
            {current === 'finish' && (
              <>
                <button type="button" className="button" onClick={finish}>
                  Kończymy
                </button>
                <button type="button" className="button quiet" onClick={() => leaveTo('import')}>
                  Wczytaj wydatki z banku
                </button>
                <button type="button" className="button quiet" onClick={() => leaveTo('goals')}>
                  Ustaw cel
                </button>
                {hasIkeOrIkze && (
                  <button type="button" className="button quiet" onClick={() => leaveTo('accounts')}>
                    Dopisz wpłaty na IKE i IKZE
                  </button>
                )}
              </>
            )}
            {step && (
              <span className="guide-move">
                <button type="button" className="button quiet" onClick={() => move(-1)}>
                  Wstecz
                </button>
                <button type="button" className={added && !unpriced && !depositTo ? 'button' : 'button quiet'} onClick={() => move(1)}>
                  {entries.length > 0 ? 'Dalej' : step.skip}
                </button>
              </span>
            )}
          </div>
        </div>
      </section>
      {opened && <GuideForm opened={opened} onClose={() => setOpened(null)} />}
    </>
  );
}

function GuideForm({ opened, onClose }: { opened: Opened; onClose(): void }) {
  const { data } = useStore();
  if (opened.form === 'market') {
    return (
      <Dialog title="Skąd brać ceny?" onClose={onClose}>
        <MarketSource />
        <div className="row" style={{ marginTop: 18 }}>
          <button type="button" className="button" onClick={onClose}>
            Gotowe
          </button>
        </div>
      </Dialog>
    );
  }
  let tips: Tips | null = null;
  let form: ReactNode = null;
  if (opened.form === 'price') {
    const asset = data.asset.find((item) => item.id === opened.assetId);
    tips = PRICE_TIPS;
    form = asset && <AssetEventForm asset={asset} onClose={onClose} />;
  } else if (opened.form === 'contribution') {
    form = <ContributionForm start={opened.start} onClose={onClose} />;
  } else if (opened.form === 'edit') {
    const { type, id } = opened.entry;
    const person = type === 'person' && data.person.find((item) => item.id === id);
    const income = type === 'income' && data.income.find((item) => item.id === id);
    const expense = type === 'expense' && data.expense.find((item) => item.id === id);
    if (person) form = <PersonForm person={person} onClose={onClose} />;
    if (income) form = <IncomeForm income={income} onClose={onClose} />;
    if (expense) form = <ExpenseForm expense={expense} onClose={onClose} />;
  } else {
    const { opens, label } = opened.action;
    tips = opened.action.tips;
    if (opens.form === 'person') form = <PersonForm onClose={onClose} />;
    if (opens.form === 'income') form = <IncomeForm onClose={onClose} />;
    if (opens.form === 'expense') form = <ExpenseForm onClose={onClose} />;
    if (opens.form === 'asset') form = <AssetForm start={{ kinds: opens.kinds, title: label }} onClose={onClose} />;
    if (opens.form === 'debt') form = <LiabilityForm start={{ kind: opens.kind, title: label }} onClose={onClose} />;
  }
  return <FormTips value={tips}>{form}</FormTips>;
}

/** Waits in the menu until the family comes back to the guide. */
export function GuideReminder({ step, onResume }: { step: StepId; onResume(): void }) {
  return (
    <button type="button" className="menu-item outlined" onClick={onResume}>
      <span className="grosik" style={{ width: 28 }}>
        <GrosikFace />
      </span>
      <span>
        <span className="line-title">Wróć do Grosika</span>
        <span className="line-note">
          krok {STEP_IDS.indexOf(step)} z {STEPS.length}
        </span>
      </span>
    </button>
  );
}
