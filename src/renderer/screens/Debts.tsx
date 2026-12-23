import { useMemo, useState } from 'react';
import { yearOf } from '../../core/dates';
import { balanceOn, instalmentsOf, simulateLoan, type Effect, type Instalment } from '../../core/loans';
import type { Loan } from '../../core/model';
import { parseMoney } from '../../core/money';
import type { Navigate } from '../App';
import { GrosikFace } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { LIABILITY_ICONS } from '../components/icons';
import { Position, Segmented, TextField } from '../components/ui';
import { LiabilityForm } from '../forms/LiabilityForm';
import { duration, monthYear, plural, zl, zlGr } from '../format';
import { useStore } from '../store';

function Curve({ base, planned, opening }: { base: Instalment[]; planned: Instalment[]; opening: number }) {
  const length = base.length;
  const path = (rows: Instalment[]) =>
    [opening, ...rows.map((row) => row.balance)]
      .map((value, index) => `${index ? 'L' : 'M'}${((index / length) * 300).toFixed(2)} ${(96 - (value / opening) * 92).toFixed(2)}`)
      .join('');
  const first = yearOf(base[0]!.date);
  const last = yearOf(base.at(-1)!.date);
  return (
    <section className="card">
      <h2 className="serif" style={{ marginBottom: 8 }}>
        Ile zostanie do spłaty
      </h2>
      <div className="legend" style={{ marginBottom: 12 }}>
        <span>
          <span style={{ width: 22, height: 4, background: 'var(--mut)' }} />
          Bez nadpłaty
        </span>
        <span>
          <span style={{ width: 22, height: 4, background: 'var(--accent)' }} />Z nadpłatą
        </span>
      </div>
      <div className="chart">
        <div className="scale" aria-hidden="true">
          <span>{zl(opening).replace(/\u00a0zł$/, '')}</span>
          <span>{zl(opening / 2).replace(/\u00a0zł$/, '')}</span>
          <span>0</span>
        </div>
        <div className="grow">
          <div className="plot">
            <svg role="img" aria-label={`Bez nadpłaty zostaje ${plural(length, 'rata', 'raty', 'rat')}, z nadpłatą ${planned.length}`} viewBox="0 0 300 100" preserveAspectRatio="none">
              <path d="M0 4H300M0 50H300M0 96H300" stroke="var(--line)" vectorEffect="non-scaling-stroke" fill="none" />
              <path d={path(base)} stroke="var(--mut)" strokeWidth="3" vectorEffect="non-scaling-stroke" fill="none" />
              <path d={path(planned)} stroke="var(--accent)" strokeWidth="4" vectorEffect="non-scaling-stroke" fill="none" />
            </svg>
          </div>
          <div className="ends">
            <span>{first}</span>
            {last - first > 3 && <span>{Math.round((first + last) / 2)}</span>}
            <span>{last}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Calculator({ loan, loans, onSelect }: { loan: Loan; loans: Loan[]; onSelect(id: string): void }) {
  const { today } = useStore();
  const base = useMemo(() => simulateLoan(loan).instalments.filter((row) => row.date > today), [loan, today]);
  // Taken from the first future instalment, so it also works for a loan that has not started yet.
  const balance = base[0]!.balance + base[0]!.capital + base[0]!.overpayment;
  const payment = base[0]!.payment;
  // Sliders fit the size of the loan.
  const round = (value: number, step: number) => Math.max(step, Math.ceil(value / step) * step);
  const monthlyMax = round(payment, 10_000);
  const onceMax = round(balance / 2, 100_000);
  const [monthly, setMonthly] = useState(Math.min(50_000, monthlyMax));
  const [once, setOnce] = useState(0);
  const [effect, setEffect] = useState<Effect>('shorter');
  const [fee, setFee] = useState('0');
  const onceAfter = Math.min(12, base.length);

  const planned = useMemo(
    () => simulateLoan(loan, { monthly, once, onceAfter, from: today, effect }).instalments.filter((row) => row.date > today),
    [loan, monthly, once, onceAfter, today, effect],
  );
  const sum = (rows: Instalment[], pick: (row: Instalment) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const baseInterest = sum(base, (row) => row.interest);
  const interest = sum(planned, (row) => row.interest);
  const overpaid = sum(planned, (row) => row.overpayment);
  const feePercent = parseMoney(fee.replace('%', ''));
  const feeAmount = Math.round((overpaid * (feePercent ?? 0)) / 10_000);
  const earlier = base.length - planned.length;
  const end = planned.at(-1)!.date;
  const originalEnd = base.at(-1)!.date;
  const progress = `${((planned.length / base.length) * 100).toFixed(1)}%`;
  const nothing = monthly === 0 && once === 0;
  const lastRegular = planned.at(-2) ?? planned.at(-1)!;

  return (
    <>
      <Hero pattern="debts">
        <div className="row between">
          <h1>{loan.name}: ile odsetek oszczędzicie</h1>
          {loans.length > 1 && (
            <select className="hero-button" aria-label="Kredyt w kalkulatorze" value={loan.id} onChange={(event) => onSelect(event.target.value)} style={{ background: 'var(--note)' }}>
              {loans.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div aria-live="polite">
          <div className="hero-value serif" data-testid="saved-interest">
            {zlGr(baseInterest - interest)}
          </div>
          <div className="hero-note">
            {nothing
              ? 'Przesuń suwak, a Grosik ruszy do mety.'
              : effect === 'lower'
                ? 'Raty maleją, a koniec spłaty prawie się nie zmienia.'
                : earlier === 0
                  ? 'Meta zostaje w tym samym miesiącu, ale odsetek jest mniej.'
                  : `Meta bliżej o ${duration(earlier)}.${earlier >= 120 ? ' Grosik skacze z radości.' : ''}`}
          </div>
        </div>
        <div className="race">
          <div className="track" />
          <div className="track done" style={{ width: progress }} />
          <div className="runner" style={{ left: progress }}>
            <div className={earlier >= 120 ? 'grosik hopping' : 'grosik'}>
              <GrosikFace />
            </div>
          </div>
          <svg className="flag" aria-hidden="true" width="34" height="58" viewBox="0 0 34 58">
            <path d="M4 58V4M4 5h26l-6 9 6 9H4" fill="#ffffff" fillOpacity=".9" stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <div className="caption" style={{ left: 0 }}>
            {monthYear(base[0]!.date)}
          </div>
          <div className="caption" style={{ right: -40 }}>
            {monthYear(originalEnd)}
          </div>
        </div>
      </Hero>
      <div className="columns" style={{ alignItems: 'stretch' }}>
        <section className="card stack" style={{ gap: 18 }}>
          <h2 className="serif">Ile chcecie nadpłacać?</h2>
          <label>
            <span className="row between">
              Co miesiąc<strong>{zl(monthly)}</strong>
            </span>
            <input type="range" min={0} max={monthlyMax} step={monthlyMax > 200_000 ? 10_000 : 5_000} value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} />
          </label>
          <label>
            <span className="row between">
              Jednorazowo po {onceAfter}. racie od dziś<strong>{zl(once)}</strong>
            </span>
            <input type="range" min={0} max={onceMax} step={onceMax > 5_000_000 ? 500_000 : 10_000} value={once} onChange={(event) => setOnce(Number(event.target.value))} />
          </label>
          <Segmented
            label="Efekt nadpłaty"
            value={effect}
            options={[
              { value: 'shorter', label: 'Krótszy okres' },
              { value: 'lower', label: 'Niższa rata' },
            ]}
            onChange={setEffect}
          />
          <TextField label="Prowizja za nadpłatę, %" type="money" value={fee} onChange={setFee} error={feePercent === null ? 'Wpisz procent, na przykład 1,5.' : undefined} />
        </section>
        <section className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '24px 20px', alignContent: 'center' }}>
          {[
            { label: 'Koniec spłaty', value: monthYear(end), note: earlier ? `wcześniej o ${duration(earlier)}` : 'bez zmian' },
            { label: effect === 'lower' ? 'Rata pod koniec' : 'Rata', value: zlGr(effect === 'lower' ? lastRegular.payment : payment), note: `bez nadpłaty ${zlGr(payment)}` },
            { label: 'Odsetki od dziś', value: zlGr(interest), note: `bez nadpłaty ${zlGr(baseInterest)}` },
            { label: 'Suma nadpłat', value: zlGr(overpaid), note: feeAmount > 0 ? `prowizja ${zlGr(feeAmount)}, nieodjęta od oszczędności` : 'bez prowizji' },
          ].map((item) => (
            <div key={item.label}>
              <div className="muted">{item.label}</div>
              <div className="serif" style={{ fontSize: 24, fontWeight: 700 }}>
                {item.value}
              </div>
              <div className="small muted">{item.note}</div>
            </div>
          ))}
        </section>
      </div>
      <Curve base={base} planned={planned} opening={balance} />
    </>
  );
}

export function Debts({ navigate, selected }: { navigate: Navigate; selected?: string | undefined }) {
  const { data, today } = useStore();
  const [adding, setAdding] = useState(false);
  const [chosen, setChosen] = useState(selected);
  const debts = useMemo(
    () => data.liability.map((liability) => ({ liability, balance: balanceOn(liability, today), next: instalmentsOf(liability).find((row) => row.date > today) })).sort((a, b) => b.balance - a.balance),
    [data.liability, today],
  );
  const loans = debts.filter((debt) => debt.next && debt.liability.kind !== 'lease').map((debt) => debt.liability as Loan);
  const loan = loans.find((item) => item.id === chosen) ?? loans[0];
  const total = debts.reduce((sum, debt) => sum + debt.balance, 0);

  return (
    <div className="screen">
      {loan ? (
        <Calculator key={loan.id} loan={loan} loans={loans} onSelect={setChosen} />
      ) : (
        <Hero pattern="debts">
          <h1>Zobowiązania</h1>
          <div className="hero-value serif">{zl(total)}</div>
          <div className="hero-note">{debts.length === 0 ? 'Żadnych długów. Grosik bije brawo.' : 'Kalkulator nadpłaty pojawi się, gdy dodasz kredyt.'}</div>
        </Hero>
      )}
      <section className="card">
        <div className="card-head">
          <h2 className="serif">Jesteśmy winni</h2>
          <h2 className="serif">{zl(total)}</h2>
        </div>
        {debts.map(({ liability, balance, next }) => (
          <Position
            key={liability.id}
            icon={LIABILITY_ICONS[liability.kind]}
            name={liability.name}
            note={next ? `następna rata ${zlGr(next.payment)}` : 'spłacone'}
            value={zl(balance)}
            onOpen={() => navigate({ name: 'debt', id: liability.id })}
          />
        ))}
        <button type="button" className="button" style={{ marginTop: 14 }} onClick={() => setAdding(true)}>
          Dodaj zobowiązanie
        </button>
      </section>
      {loan && <p className="small muted">Liczymy odsetki co miesiąc. Bank może liczyć je dziennie i pobrać prowizję, więc wynik jest przybliżeniem.</p>}
      {adding && <LiabilityForm onClose={() => setAdding(false)} />}
    </div>
  );
}
