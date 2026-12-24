import { useMemo, type ReactNode } from 'react';
import { addMonths, endOfMonth, monthOf, yearOf, type IsoMonth } from '../../core/dates';
import type { MonthSummary, Occurrence } from '../../core/expenses';
import { adjustable, availableSavings, everydaySpending, forecastMonths, type MonthForecast } from '../../core/forecast';
import { summariseGoals } from '../../core/goals';
import { balanceOn, rateOn } from '../../core/loans';
import type { Loan } from '../../core/model';
import { contributionLimit } from '../../core/retirement';
import { taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { CATEGORY_NAMES, dayMonth, monthName, monthYear, percent, plural, zl, zlGr } from '../format';
import { useStore } from '../store';
import { GrosikFace } from './Grosik';
import { Icon, type IconName } from './icons';

const AHEAD = 6;

function Hint({ icon, title, note, action, onOpen }: { icon: IconName; title: string; note: ReactNode; action?: string; onOpen?(): void }) {
  return (
    <div className="line">
      <span className="tile">
        <Icon name={icon} />
      </span>
      <span className="grow">
        <span className="line-title">{title}</span>
        <span className="line-note">{note}</span>
      </span>
      {onOpen && (
        <button type="button" className="icon-button" aria-label={action} title={action} onClick={onOpen}>
          <Icon name="right" size={18} />
        </button>
      )}
    </div>
  );
}

function SurplusHints({ month, surplus, shortfall, navigate }: { month: IsoMonth; surplus: number; shortfall: MonthForecast | undefined; navigate: Navigate }) {
  const { data, today } = useStore();
  const goals = useMemo(() => summariseGoals(data, today).monthly, [data, today]);
  const year = yearOf(month);
  const rules = taxRules(year);
  const limit = (account: 'IKE' | 'IKZE') =>
    rules ? data.person.reduce((sum, person) => sum + contributionLimit(data.contribution, person.id, account, rules).left, 0) : 0;
  const ike = limit('IKE');
  const ikze = limit('IKZE');
  const date = endOfMonth(month);
  const loan = data.liability
    .filter((item): item is Loan => item.kind !== 'lease' && item.firstPayment <= date && balanceOn(item, date) > 0)
    .sort((a, b) => rateOn(b, date) - rateOn(a, date))[0];
  return (
    <>
      <h3>Co można z tym zrobić</h3>
      {shortfall && (
        <Hint
          icon="wallet"
          title={`Odłożyć na ${monthYear(shortfall.month)}`}
          note={`Zabraknie wtedy ${zl(-shortfall.balance!)}. Część nadwyżki może na to poczekać.`}
        />
      )}
      {goals > 0 && (
        <Hint
          icon="jar"
          title="Odłożyć na cele"
          note={`Żeby zdążyć z terminami, potrzeba ${zl(goals)} miesięcznie.`}
          action="Otwórz cele"
          onOpen={() => navigate({ name: 'goals' })}
        />
      )}
      <Hint
        icon="race"
        title="Porównać możliwości"
        note={`Symulacja pokaże, co zrobi z ${zl(surplus)} nadpłata, ETF, obligacje albo złoto.`}
        action="Otwórz symulację z tą kwotą"
        onOpen={() => navigate({ name: 'simulation', amount: Math.floor(surplus / 100) * 100 })}
      />
      {ike + ikze > 0 && (
        <Hint
          icon="shield"
          title="Zainwestować na IKE lub IKZE"
          note={`Wolny limit na ${year} rok: IKE ${zl(ike)}, IKZE ${zl(ikze)}.`}
          action="Otwórz IKE, IKZE, OKI"
          onOpen={() => navigate({ name: 'accounts' })}
        />
      )}
      {loan && (
        <Hint
          icon="percent"
          title={`Nadpłacić: ${loan.name}`}
          note={`Ma najwyższe oprocentowanie, ${percent(rateOn(loan, date))}. Kalkulator pokaże, ile odsetek zniknie.`}
          action="Otwórz kalkulator nadpłaty"
          onOpen={() => navigate({ name: 'debts', id: loan.id })}
        />
      )}
      <Hint icon="chart" title="Kupić inne aktywa albo odłożyć" note="Zakup dopisz potem do aktywów, a wpłatę do stanu konta." action="Otwórz majątek" onOpen={() => navigate({ name: 'wealth' })} />
    </>
  );
}

function ShortfallHints({ missing, summary, limits, onEdit }: { missing: number; summary: MonthSummary; limits: number; onEdit(item: Occurrence): void }) {
  const { data, today } = useStore();
  const savings = useMemo(() => availableSavings(data, today), [data, today]);
  const expenses = adjustable(summary).slice(0, 3);
  return (
    <>
      <h3>Jak to domknąć</h3>
      {expenses.map((item) => (
        <Hint
          key={item.sourceId}
          icon="receipt"
          title={`Przełożyć lub zmniejszyć: ${item.name}`}
          note={`${dayMonth(item.date)}, ${zl(item.amount)}.${item.amount >= missing ? ' Przełożenie tego jednego wydatku wystarczy.' : ''}`}
          action={`Zmień wydatek: ${item.name}`}
          onOpen={() => onEdit(item)}
        />
      ))}
      {limits > 0 && (
        <Hint
          icon="shield"
          title="Zmieścić się w limitach"
          note={`Codzienne wydatki mogą wyjść poza limity o ${zl(limits)}. ${limits >= missing ? 'Pilnowanie limitów wystarczy.' : 'Jeśli się zmieścicie, o tyle mniej zabraknie.'}`}
        />
      )}
      {expenses.length === 0 && limits === 0 && <Hint icon="receipt" title="Obniżyć codzienne wydatki" note="Nie ma zaplanowanych jednorazowych wydatków, które można przełożyć." />}
      <Hint
        icon="wallet"
        title={savings > 0 ? `Dołożyć ${zl(Math.min(savings, missing))} z oszczędności` : 'Dołożyć z oszczędności'}
        note={
          savings >= missing
            ? `Na kontach i lokatach macie ${zl(savings)}. Zostanie ${zl(savings - missing)}.`
            : savings > 0
              ? `To wszystko, co macie na kontach i lokatach. Zabraknie jeszcze ${zl(missing - savings)}.`
              : 'W majątku nie ma jeszcze konta ani lokaty z pieniędzmi.'
        }
      />
    </>
  );
}

/** The headline for a month's result, shared with the page header. */
export function balanceLabel(forecast: MonthForecast, today: string): string {
  const past = forecast.month < monthOf(today);
  if (forecast.balance! < 0) return past ? 'Zabrakło' : 'Prognozowany niedobór';
  return past ? 'Zostało z dochodów' : 'Prognozowana nadwyżka';
}

export function Forecast(props: {
  forecast: MonthForecast;
  summary: MonthSummary;
  /** What keeping the category limits would save. */
  limits: number;
  navigate: Navigate;
  onMonth(month: IsoMonth): void;
  onEdit(item: Occurrence): void;
}) {
  const { forecast, summary, limits, navigate, onMonth, onEdit } = props;
  const { data, today } = useStore();
  const now = monthOf(today);
  const ahead = useMemo(() => forecastMonths(data, Array.from({ length: AHEAD }, (_, index) => addMonths(now, index)), today), [data, now, today]);
  const history = useMemo(() => everydaySpending(data, today).months, [data, today]);
  const { month, income, balance } = forecast;
  const past = month < now;

  if (income === null || balance === null) {
    const year = yearOf(month);
    return (
      <section className="card">
        <div className="card-head">
          <h2 className="serif">Ile zostanie na koniec miesiąca</h2>
          {data.income.length === 0 && (
            <button type="button" className="button" onClick={() => navigate({ name: 'income' })}>
              Przejdź do dochodów
            </button>
          )}
        </div>
        <p className="muted">
          {data.income.length === 0
            ? 'Dodaj stałe dochody, a policzę prognozowaną nadwyżkę albo niedobór.'
            : `Nie znam zasad podatkowych na ${year} rok, więc nie policzę dochodu na rękę.`}
        </p>
      </section>
    );
  }

  const everydayNote =
    history === 0
      ? 'Nie ma jeszcze pełnego miesiąca z wydatkami, więc nie ma z czego jej policzyć.'
      : forecast.everyday.length === 0
        ? 'Typowa kwota na ten miesiąc jest już wydana.'
        : `${forecast.everyday.map((item) => `${CATEGORY_NAMES[item.category].toLowerCase()} ${zl(item.amount)}`).join(', ')}. Na podstawie ${plural(history, 'miesiąca', 'miesięcy', 'miesięcy')}.`;
  const rows = [
    { label: 'Dochód na rękę', note: 'Bez zwrotu podatku, bo przychodzi dopiero po rocznym rozliczeniu.', value: income },
    ...(forecast.paid > 0 ? [{ label: 'Zapłacone', value: -forecast.paid }] : []),
    ...(past && forecast.planned === 0 ? [] : [{ label: past ? 'Niezapłacone' : 'Zaplanowane', value: -forecast.planned }]),
    ...(past ? [] : [{ label: 'Codzienne wydatki, prognoza', note: everydayNote, value: -forecast.everydayTotal }]),
  ];

  return (
    <section className="card" aria-label="Prognoza budżetu">
      <div className="outlook" role="group" aria-label="Najbliższe miesiące">
        {ahead.map((item) => (
          <button type="button" key={item.month} aria-pressed={item.month === month} onClick={() => onMonth(item.month)}>
            <span>{monthName(item.month)}</span>
            <strong className={item.balance !== null && item.balance < 0 ? 'missing' : undefined}>
              {item.balance === null ? 'brak danych' : `${item.balance > 0 ? '+' : ''}${zl(item.balance)}`}
            </strong>
          </button>
        ))}
      </div>
      <div className="split">
        <div className="wide">
          <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 10 }}>
            <span className={balance >= 0 ? 'grosik hopping' : 'grosik'} style={{ width: 62 }} key={`${month}${balance >= 0}`}>
              <GrosikFace />
            </span>
            <div aria-live="polite">
              <h2 className="serif">
                {balanceLabel(forecast, today)}: <span className={balance < 0 ? 'missing nowrap' : 'nowrap'} data-testid="forecast-balance">{zl(Math.abs(balance))}</span>
              </h2>
              <div className="muted">
                {monthYear(month).replace(/^./, (letter) => letter.toUpperCase())}. {past ? 'Ten miesiąc jest już zamknięty.' : balance < 0 ? 'Grosik szuka drobnych po kieszeniach.' : 'Grosik już kombinuje, co z tym zrobić.'}
              </div>
            </div>
          </div>
          {rows.map((row) => (
            <div className="line" key={row.label}>
              <span className="grow">
                <span className="line-title">{row.label}</span>
                {row.note && <span className="line-note">{row.note}</span>}
              </span>
              <span className="nowrap">{zlGr(row.value)}</span>
            </div>
          ))}
          <div className="line">
            <strong className="grow">{balance < 0 ? (past ? 'Zabrakło' : 'Zabraknie') : past ? 'Zostało' : 'Zostanie'}</strong>
            <strong className="nowrap">{zlGr(Math.abs(balance))}</strong>
          </div>
        </div>
        {!past && balance !== 0 && (
          <div className="narrow">
            {balance > 0 ? (
              <SurplusHints month={month} surplus={balance} shortfall={ahead.find((item) => item.month > month && item.balance !== null && item.balance < 0)} navigate={navigate} />
            ) : (
              <ShortfallHints missing={-balance} summary={summary} limits={limits} onEdit={onEdit} />
            )}
          </div>
        )}
      </div>
      <p className="small muted" style={{ marginTop: 14 }}>
        Wpłat na cele, IKE i IKZE, zakupów aktywów i nadpłat nie odejmujemy. {!past && 'To prognoza i lista możliwości, a nie porada inwestycyjna.'}
      </p>
    </section>
  );
}
