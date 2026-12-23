import { useMemo, useState } from 'react';
import { yearOf } from '../../core/dates';
import { balanceOn, instalmentsOf, leaseTotalCost, rateOn } from '../../core/loans';
import type { Liability } from '../../core/model';
import { debtHistory, timeline } from '../../core/portfolio';
import { Hero, Stats } from '../components/Hero';
import { Icon, LIABILITY_ICONS } from '../components/icons';
import { LineChart } from '../components/LineChart';
import { BackButton, Segmented } from '../components/ui';
import { LiabilityForm } from '../forms/LiabilityForm';
import { OverpaymentForm } from '../forms/OverpaymentForm';
import { longDate, monthYear, number, plural, zl, zlGr } from '../format';
import { useStore } from '../store';
import { changeText, RANGE_TEXT, RANGES } from './Wealth';

const PAGE = 12;

export function DebtDetail({ liability, onBack, onCalculate }: { liability: Liability; onBack(): void; onCalculate(): void }) {
  const { data, today, put } = useStore();
  const [range, setRange] = useState(12);
  const [view, setView] = useState<'past' | 'future'>('past');
  const [count, setCount] = useState(PAGE);
  const [dialog, setDialog] = useState<'edit' | 'overpayment' | null>(null);

  const schedule = useMemo(() => instalmentsOf(liability), [liability]);
  const dates = useMemo(() => timeline(today, range), [today, range]);
  const values = useMemo(() => debtHistory(liability, dates), [liability, dates]);
  const balance = balanceOn(liability, today, schedule);
  const past = schedule.filter((row) => row.date <= today).reverse();
  const future = schedule.filter((row) => row.date > today);
  const rows = view === 'past' ? past : future;
  const thisYear = schedule.filter((row) => yearOf(row.date) === yearOf(today));
  const next = future[0];
  const end = schedule.at(-1)!.date;
  const loan = liability.kind === 'lease' ? null : liability;

  const nextRate = loan?.loan.rates.find((rate) => rate.from > today);

  const stats = [
    { label: next ? 'Następna rata' : 'Ostatnia rata', value: zlGr((next ?? schedule.at(-1)!).payment), note: longDate((next ?? schedule.at(-1)!).date) },
    loan
      ? {
          label: `Odsetki w ${yearOf(today)} roku`,
          value: zlGr(thisYear.reduce((sum, row) => sum + row.interest, 0)),
          note: nextRate
            ? `stopa ${number(rateOn(loan, today))}%, od ${longDate(nextRate.from)} ${number(nextRate.percent)}%`
            : `stopa ${number(rateOn(loan, today))}%`,
        }
      : { label: 'Koszt całego leasingu', value: zl(leaseTotalCost(liability as Extract<Liability, { kind: 'lease' }>)), note: 'z opłatą wstępną i wykupem' },
    { label: 'Koniec spłaty', value: monthYear(end), note: next ? `zostało ${plural(future.length, 'rata', 'raty', 'rat')}` : 'spłacone' },
  ];

  const removeOverpayment = (index: number) => {
    if (!loan) return;
    const overpayments = loan.loan.overpayments.filter((_, position) => position !== index);
    void put('liability', { ...loan, loan: { ...loan.loan, overpayments } });
  };

  return (
    <div className="screen">
      <BackButton onClick={onBack}>Wróć</BackButton>
      <Hero pattern="debts">
        <div className="row between">
          <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
            <span className="tile" style={{ width: 52, height: 52, background: '#ffffff26' }}>
              <Icon name={LIABILITY_ICONS[liability.kind]} size={28} />
            </span>
            <h1 style={{ fontSize: 22 }}>{liability.name}</h1>
          </div>
          <button type="button" className="hero-button" onClick={() => setDialog('edit')}>
            <Icon name="pencil" size={18} />
            Edytuj
          </button>
        </div>
        <div className="hero-value serif" style={{ marginTop: 16 }}>
          {zl(balance)}
        </div>
        <div className="hero-note">
          {changeText(values[0]!, balance)} przez {RANGE_TEXT[range]}
        </div>
        <Stats items={stats} />
      </Hero>
      <section className="card">
        <div className="card-head">
          <h2 className="serif">Ile zostało do spłaty</h2>
          <Segmented label="Okres wykresu" value={range} options={RANGES} onChange={setRange} />
        </div>
        <LineChart label={`${liability.name}, saldo w czasie`} points={dates.map((date, index) => ({ date, value: values[index]! }))} />
      </section>
      <div className="split">
        <section className="card wide">
          <div className="card-head">
            <h2 className="serif">Raty</h2>
            <Segmented
              label="Które raty"
              value={view}
              options={[
                { value: 'past', label: 'Zapłacone' },
                { value: 'future', label: 'Harmonogram' },
              ]}
              onChange={(value) => {
                setView(value);
                setCount(PAGE);
              }}
            />
          </div>
          {rows.length === 0 && <p className="empty">{view === 'past' ? 'Pierwsza rata dopiero przed Wami.' : 'Wszystko spłacone.'}</p>}
          {rows.length > 0 && (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    {loan && <th scope="col" className="amount">Kapitał</th>}
                    {loan && <th scope="col" className="amount">Odsetki</th>}
                    <th scope="col" className="amount">Rata</th>
                    <th scope="col" className="amount">Zostaje</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, count).map((row) => (
                    <tr key={row.number}>
                      <th scope="row">
                        {longDate(row.date)}
                        {row.overpayment > 0 && <div className="tiny muted">potem nadpłata {zlGr(row.overpayment)}</div>}
                      </th>
                      {loan && <td className="amount">{zlGr(row.capital)}</td>}
                      {loan && <td className="amount">{zlGr(row.interest)}</td>}
                      <td className="amount strong">{zlGr(row.payment)}</td>
                      <td className="amount muted">{zl(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > count && (
            <button type="button" className="button quiet" style={{ marginTop: 14 }} onClick={() => setCount(count + 5 * PAGE)}>
              Pokaż więcej
            </button>
          )}
        </section>
        <section className="card soft narrow">
          <h2 className="serif" style={{ fontSize: 22, marginBottom: 8 }}>
            Nadpłaty
          </h2>
          {loan ? (
            <>
              <p>Sprawdź w kalkulatorze, co da nadpłata. Gdy naprawdę wyślesz pieniądze do banku, zapisz ją tutaj.</p>
              {loan.loan.overpayments.map((item, index) => (
                <div className="line" key={`${item.date}-${index}`}>
                  <span className="grow">
                    <span className="line-title">{zlGr(item.amount)}</span>
                    <span className="line-note">
                      {longDate(item.date)}, {item.effect === 'shorter' ? 'krótszy okres' : 'niższa rata'}
                    </span>
                  </span>
                  <button type="button" className="icon-button" aria-label={`Usuń nadpłatę z ${longDate(item.date)}`} onClick={() => removeOverpayment(index)}>
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
              <div className="row" style={{ marginTop: 16 }}>
                {next && (
                  <button type="button" className="button" onClick={onCalculate}>
                    Sprawdź nadpłatę
                  </button>
                )}
                {past.length > 0 && next && (
                  <button type="button" className="button quiet" onClick={() => setDialog('overpayment')}>
                    Zapisz nadpłatę
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>Wcześniejsza spłata leasingu zależy od umowy, dlatego na razie nie ma tu kalkulatora.</p>
          )}
        </section>
      </div>
      <p className="small muted">
        Liczymy odsetki co miesiąc, a bank może liczyć je dziennie, więc raty mogą się trochę różnić od harmonogramu z umowy.
        {data.paymentMark.some((mark) => mark.sourceId === liability.id && !mark.paid) && ' Rata oznaczona jako niezapłacona w wydatkach nadal zmniejsza tu saldo.'}
      </p>
      {dialog === 'edit' && <LiabilityForm liability={liability} onClose={() => setDialog(null)} onRemoved={onBack} />}
      {dialog === 'overpayment' && loan && <OverpaymentForm loan={loan} onClose={() => setDialog(null)} />}
    </div>
  );
}
