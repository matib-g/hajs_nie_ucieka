import { useState } from 'react';
import { daysBetween, yearOf } from '../../core/dates';
import type { Contribution } from '../../core/model';
import { assetResult, eventsOf, groupOf, okiAverage } from '../../core/portfolio';
import { contributionLimit, okiTax } from '../../core/retirement';
import { TAX_YEARS, taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { groupColor } from '../components/Allocation';
import { Hero } from '../components/Hero';
import { assetIcon, Icon } from '../components/icons';
import { Position } from '../components/ui';
import { ContributionForm } from '../forms/ContributionForm';
import { longDate, plural, zl, zlGr } from '../format';
import { useStore } from '../store';
import { startYear } from './Income';
import { valueNote } from './Wealth';

export function TaxAccounts({ navigate }: { navigate: Navigate }) {
  const { data, today, remove } = useStore();
  const [adding, setAdding] = useState<'any' | Pick<Contribution, 'personId' | 'account'> | null>(null);
  const [invested, setInvested] = useState(15_000_000);
  const [saved, setSaved] = useState(0);
  const year = startYear(today);
  const rules = taxRules(year)!;
  const okiYear = rules.oki ? year : TAX_YEARS.find((item) => taxRules(item)!.oki)!;
  const oki = taxRules(okiYear)!.oki!;

  const nameOf = (personId: string | null) => data.person.find((person) => person.id === personId)?.name ?? 'bez osoby';
  const accounts = data.asset
    .filter((asset) => asset.account !== 'regular')
    .map((asset) => {
      const events = eventsOf(data, asset.id);
      return { asset, events, value: assetResult(asset, events, data, today).value };
    })
    .sort((a, b) => b.value - a.value);
  const limits = data.person.flatMap((person) =>
    (['IKE', 'IKZE'] as const).map((account) => ({
      key: `${person.id}-${account}`,
      personId: person.id,
      account,
      name: `${account}, ${person.name}`,
      worth: accounts.reduce((sum, { asset, value }) => sum + (asset.account === account && asset.personId === person.id ? value : 0), 0),
      ...contributionLimit(data, person.id, account, rules),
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
          <h2 className="serif">Wasze konta</h2>
          {accounts.length > 0 && <h2 className="serif">{zl(accounts.reduce((sum, { value }) => sum + value, 0))}</h2>}
        </div>
        {accounts.length === 0 && (
          <p className="empty">Tu pojawi się każde aktywo, które w polu „Konto” ma IKE, IKZE albo OKI. Dodacie je na ekranie Majątek, a w już dodanym zmienicie to pole.</p>
        )}
        {accounts.map(({ asset, events, value }) => (
          <Position
            key={asset.id}
            icon={assetIcon(asset)}
            tint={`color-mix(in srgb, ${groupColor(groupOf(asset))} 26%, var(--card))`}
            name={asset.name}
            note={`${asset.account}, ${nameOf(asset.personId)}`}
            value={zl(value)}
            change={valueNote(asset, events, data, today)}
            onOpen={() => navigate({ name: 'asset', id: asset.id })}
          />
        ))}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="serif">Wpłaty w {year} roku</h2>
          <button type="button" className="button" onClick={() => (data.person.length === 0 ? navigate({ name: 'settings' }) : setAdding('any'))}>
            {data.person.length === 0 ? 'Najpierw dodaj osobę' : 'Zapisz wpłatę'}
          </button>
        </div>
        <p className="muted" style={{ margin: '4px 0 18px' }}>
          Limit zależy od tegorocznych wpłat, a nie od wartości konta. Dlatego wpłaty zapisujecie osobno. Majątku to nie zmienia.
        </p>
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
              {limit.worth > 0 && limit.paid === 0 && (
                <div className="small" style={{ marginTop: 10 }}>
                  <p style={{ marginBottom: 8 }}>
                    Na koncie jest {zl(limit.worth)}. Część z tego wpłaciliście w {year} roku?
                  </p>
                  <button
                    type="button"
                    className="button quiet"
                    aria-label={`Zapisz wpłatę: ${limit.name}`}
                    onClick={() => setAdding({ personId: limit.personId, account: limit.account })}
                  >
                    Zapisz wpłatę
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {contributions.length > 0 && (
          <div style={{ marginTop: 20 }}>
            {contributions.map((item) => (
              <div className="line" key={item.id}>
                <span className="grow">
                  <span className="line-title">
                    {item.account}, {nameOf(item.personId)}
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
      {adding && <ContributionForm {...(adding !== 'any' && { start: adding })} onClose={() => setAdding(null)} />}
    </div>
  );
}
