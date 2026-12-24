import { useState } from 'react';
import { daysBetween, yearOf } from '../../core/dates';
import { okiAverage } from '../../core/portfolio';
import { contributionLimit, okiTax } from '../../core/retirement';
import { TAX_YEARS, taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { Hero } from '../components/Hero';
import { Icon } from '../components/icons';
import { ContributionForm } from '../forms/ContributionForm';
import { longDate, plural, zl, zlGr } from '../format';
import { useStore } from '../store';
import { startYear } from './Income';

export function TaxAccounts({ navigate }: { navigate: Navigate }) {
  const { data, today, remove } = useStore();
  const [adding, setAdding] = useState(false);
  const [invested, setInvested] = useState(15_000_000);
  const [saved, setSaved] = useState(0);
  const year = startYear(today);
  const rules = taxRules(year)!;
  const okiYear = rules.oki ? year : TAX_YEARS.find((item) => taxRules(item)!.oki)!;
  const oki = taxRules(okiYear)!.oki!;

  const limits = data.person.flatMap((person) =>
    (['IKE', 'IKZE'] as const).map((account) => ({
      key: `${person.id}-${account}`,
      name: `${account}, ${person.name}`,
      ...contributionLimit(data.contribution, person.id, account, rules),
    })),
  );
  const left = limits.reduce((sum, limit) => sum + limit.left, 0);
  const days = daysBetween(today, `${year}-12-31`);
  const contributions = data.contribution.filter((item) => yearOf(item.date) === year).sort((a, b) => b.date.localeCompare(a.date));
  const owners = data.person.filter((person) => data.asset.some((asset) => asset.account === 'OKI' && asset.personId === person.id));
  const example = okiTax({ investment: invested, savings: saved, other: 0 }, oki);
  const rate = String(oki.rate).replace('.', ',');

  return (
    <div className="screen">
      <Hero pattern="accounts">
        <h1>Niewykorzystany limit IKE i IKZE na {year} rok</h1>
        <div className="hero-value serif">{zl(left)}</div>
        <div className="hero-note">
          {days >= 0 && `Do końca roku ${plural(days, 'dzień', 'dni', 'dni')}. `}1 stycznia limity ruszają od nowa.
        </div>
      </Hero>

      <section className="card">
        <div className="card-head">
          <h2 className="serif">Wpłaty w {year} roku</h2>
          <button type="button" className="button" onClick={() => (data.person.length === 0 ? navigate({ name: 'settings' }) : setAdding(true))}>
            {data.person.length === 0 ? 'Najpierw dodaj osobę' : 'Zapisz wpłatę'}
          </button>
        </div>
        <div className="columns">
          {limits.map((limit) => (
            <div key={limit.key}>
              <div className="row between" style={{ marginBottom: 6 }}>
                <strong>{limit.name}</strong>
                <span className="row" style={{ gap: 8 }}>
                  {limit.paid > limit.limit ? `o ${zl(limit.paid - limit.limit)} za dużo` : limit.left > 0 ? `zostało ${zl(limit.left)}` : 'komplet'}
                  {limit.left === 0 && limit.paid <= limit.limit && <span className="coin" aria-hidden="true" />}
                </span>
              </div>
              <div className="meter">
                <div style={{ width: `${Math.min(100, (limit.paid / limit.limit) * 100)}%` }} />
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                {zl(limit.paid)} z {zl(limit.limit)}
              </div>
            </div>
          ))}
        </div>
        {contributions.length > 0 && (
          <div style={{ marginTop: 20 }}>
            {contributions.map((item) => (
              <div className="line" key={item.id}>
                <span className="grow">
                  <span className="line-title">
                    {item.account}, {data.person.find((person) => person.id === item.personId)?.name ?? 'bez osoby'}
                  </span>
                  <span className="line-note">{longDate(item.date)}</span>
                </span>
                <strong className="nowrap">{zlGr(item.amount)}</strong>
                <button type="button" className="icon-button" aria-label={`Usuń wpłatę z ${longDate(item.date)}`} onClick={() => void remove('contribution', item.id)}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {rules.oki && owners.length > 0 && (
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 10 }}>
            Wasze OKI w {year} roku
          </h2>
          {owners.map((person) => {
            const average = okiAverage(data, person.id, year, today);
            const result = okiTax(average, oki);
            return (
              <div className="line" key={person.id}>
                <span className="grow">
                  <span className="line-title">{person.name}</span>
                  <span className="line-note">
                    średnia wartość od stycznia {zl(average.investment + average.savings + average.other)}, zwolnione {zl(result.exempt)}
                  </span>
                </span>
                <strong className="nowrap">{zlGr(result.tax)}</strong>
              </div>
            );
          })}
        </section>
      )}

      <section className="card">
        <h2 className="serif">Podatek od OKI w {okiYear} roku</h2>
        <p className="muted" style={{ margin: '4px 0 18px' }}>
          Przesuń suwaki na średnią wartość w roku. Liczymy aktywa objęte zwolnieniem.
        </p>
        <div className="columns" style={{ alignItems: 'center' }}>
          <div className="stack" style={{ gap: 14 }}>
            <label>
              <span className="row between">
                Inwestycje<strong>{zl(invested)}</strong>
              </span>
              <input type="range" min={0} max={30_000_000} step={500_000} value={invested} onChange={(event) => setInvested(Number(event.target.value))} />
            </label>
            <label>
              <span className="row between">
                Oszczędności<strong>{zl(saved)}</strong>
              </span>
              <input type="range" min={0} max={10_000_000} step={500_000} value={saved} onChange={(event) => setSaved(Number(event.target.value))} />
            </label>
          </div>
          <div aria-live="polite">
            <div className="muted">Szacowany podatek</div>
            <div className="serif" style={{ fontSize: 44, lineHeight: 1.15, fontWeight: 700 }}>
              {zlGr(example.tax)}
            </div>
            <div className="small muted">
              Zwolnione: {zl(example.exempt)}
              <br />
              Opodatkowane: {zl(example.base)} × {rate}%
            </div>
          </div>
        </div>
      </section>
      <p className="small muted">
        To szacunek, a nie porada podatkowa. Zwolnienie OKI obejmuje {zl(oki.exemption)}, w tym najwyżej {zl(oki.savingsExemption)} oszczędności.
      </p>
      {adding && <ContributionForm onClose={() => setAdding(false)} />}
    </div>
  );
}
