import { useMemo, useState } from 'react';
import { yearOf } from '../../core/dates';
import type { Household, Income as IncomeEntity, TaxSettings } from '../../core/model';
import { NO_RELIEFS, type Reliefs } from '../../core/reliefs';
import { calculateTax, type PersonTax } from '../../core/tax';
import { TAX_YEARS, taxRules } from '../../core/taxRules';
import type { Navigate } from '../App';
import { SOCIAL_NAMES, taxFormName } from '../business';
import { Hero } from '../components/Hero';
import { Icon, INCOME_ICONS } from '../components/icons';
import { ReliefsCard } from '../components/ReliefsCard';
import { Switch } from '../components/ui';
import { IncomeForm } from '../forms/IncomeForm';
import { INCOME_NAMES, monthYear, percent, zl, zlGr } from '../format';
import { useStore } from '../store';

export function taxSettings(data: Household): TaxSettings {
  return data.taxSettings[0] ?? { id: 'tax', joint: false, deductIkze: true };
}

/** The year being viewed: the current one when its rules are known. */
export function startYear(today: string): number {
  return TAX_YEARS.includes(yearOf(today)) ? yearOf(today) : TAX_YEARS.at(-1)!;
}

export function Income({ navigate }: { navigate: Navigate }) {
  const { data, today, put } = useStore();
  const [year, setYear] = useState(() => startYear(today));
  const [editing, setEditing] = useState<IncomeEntity | 'new' | null>(null);
  const settings = taxSettings(data);
  const rules = taxRules(year)!;
  const run = (joint: boolean, deductIkze: boolean, reliefs: Reliefs = data) =>
    calculateTax({ people: data.person, incomes: data.income, contributions: data.contribution, reliefs, rules, joint, deductIkze });
  const tax = useMemo(() => run(settings.joint, settings.deductIkze), [data, rules, settings.joint, settings.deductIkze]);
  const couple = tax.jointScaleTax !== null;
  const jointGain = couple ? run(true, settings.deductIkze).net - run(false, settings.deductIkze).net : 0;
  const ikzeGain = run(settings.joint, true).net - run(settings.joint, false).net;
  const reliefGain = tax.net - run(settings.joint, settings.deductIkze, NO_RELIEFS).net;

  const sum = (pick: (person: PersonTax) => number) => tax.people.reduce((total, person) => total + pick(person), 0);
  const earns = sum((person) => person.work + person.rental + person.businessRevenue + person.businessCosts) > 0;
  const per100 = (value: number) => (tax.gross > 0 ? (value / (tax.gross + tax.child.refund)) * 100 : 0);
  const parts = [
    { label: 'na rękę', value: tax.net, background: '#ffd25e', color: '#3a2500' },
    { label: 'podatek', value: tax.total, background: '#ffffff', color: '#14304d' },
    { label: 'ZUS', value: sum((person) => person.socialContributions + person.businessContributions), background: '#a9cdf0', color: '#14304d' },
    { label: 'zdrowotna', value: sum((person) => person.healthContribution), background: '#6fa3d6', color: '#0b2036' },
  ].map((part) => ({ ...part, share: per100(part.value) }));

  const row = (label: string, pick: (person: PersonTax) => number, strong = false) => ({
    label,
    strong,
    cells: tax.people.map((person) => zl(pick(person))),
    total: zl(sum(pick)),
    empty: sum(pick) === 0,
  });
  /** Rows that make sense only for a business: left out when all of them are zero. */
  const some = (...items: ReturnType<typeof row>[]) => (items.every((item) => item.empty) ? [] : items);
  /** An amount that belongs to the parents together. */
  const shared = (label: string, value: number) => ({ label, strong: false, cells: tax.people.map(() => '–'), total: zl(value) });
  const joint = couple && settings.joint;
  const rows = [
    row('Praca i inne dochody, brutto', (person) => person.work),
    ...some(row('Zwolnione z podatku, zerowy PIT', (person) => person.exempt)),
    row('Składki ZUS od pensji', (person) => person.socialContributions),
    row('Koszty uzyskania przychodu', (person) => person.costs),
    ...some(
      row('Działalność, przychód', (person) => person.businessRevenue),
      row('Działalność, koszty', (person) => person.businessCosts),
      row('Działalność, składki ZUS', (person) => person.businessContributions),
    ),
    ...some(row('Odliczona składka zdrowotna', (person) => person.healthDeduction)),
    row('Odliczenie IKZE', (person) => person.ikzeDeduction),
    ...some(row('Inne ulgi odliczone od dochodu', (person) => person.reliefDeduction)),
    row('Podstawa według skali', (person) => person.taxBase),
    {
      label: joint ? 'Podatek według skali, razem' : 'Podatek według skali',
      strong: true,
      cells: tax.people.map((person) => (joint ? '–' : zl(person.scaleTax))),
      total: zl(tax.scaleTax),
    },
    ...(tax.child.credit > 0 ? [shared('Ulga na dzieci', -tax.child.used)] : []),
    ...(tax.child.refund > 0 ? [shared('Zwrot niewykorzystanej ulgi na dzieci', tax.child.refund)] : []),
    ...some(row('Podstawa podatku liniowego', (person) => person.linearBase), row('Podatek liniowy', (person) => person.linearTax, true)),
    ...some(row('Podstawa ryczałtu z działalności', (person) => person.lumpBase), row('Ryczałt z działalności', (person) => person.lumpTax, true)),
    row('Przychód z najmu', (person) => person.rental),
    row('Ryczałt od najmu', (person) => person.rentalTax, true),
    row('Składka zdrowotna', (person) => person.healthContribution),
  ];
  const lumpHealthOutdated = rules.business.lumpHealthYear !== year && sum((person) => person.lumpBase) > 0;
  const personName = (id: string) => data.person.find((person) => person.id === id)?.name ?? 'bez osoby';
  const change = (patch: Partial<TaxSettings>) => void put('taxSettings', { ...settings, ...patch });

  return (
    <div className="screen">
      <Hero pattern="income">
        <div className="row between">
          <h1>Podatek dochodowy za {year} rok</h1>
          <div className="row" style={{ gap: 8 }} role="group" aria-label="Rok podatkowy">
            {TAX_YEARS.map((item) => (
              <button key={item} type="button" className="hero-button" aria-pressed={item === year} style={item === year ? { background: '#ffffff', color: '#14304d' } : undefined} onClick={() => setYear(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>
        <div aria-live="polite">
          <div className="hero-value serif" data-testid="tax-total">
            {zl(tax.total)}
          </div>
          <div className="hero-note">
            {tax.gross > 0
              ? `To ${percent(per100(tax.total))} Waszych dochodów. ${tax.net >= 0 ? 'Na rękę zostaje' : 'Po składkach i podatku brakuje'} średnio ${zl(Math.abs(tax.net) / 12)} miesięcznie.`
              : earns
                ? `Koszty działalności zjadają cały dochód. Brakuje średnio ${zl(-tax.net / 12)} miesięcznie.`
                : 'Dodaj stały dochód, a policzę podatek.'}
          </div>
        </div>
        {tax.gross > 0 && tax.net >= 0 && (
          <div style={{ marginTop: 26, maxWidth: 860 }}>
            <div style={{ marginBottom: 10 }}>Tak dzieli się każde zarobione 100 zł</div>
            <div className="banknote" role="img" aria-label={parts.map((part) => `${part.label} ${zlGr(part.share * 100)}`).join(', ')}>
              {parts.map((part) => (
                <div key={part.label} style={{ flex: `${part.share} 1 0`, background: part.background, color: part.color }}>
                  {part.share >= 10 && <div className="serif" style={{ fontSize: 25, lineHeight: 1.1, fontWeight: 700 }}>{Math.round(part.share)} zł</div>}
                  {part.share >= 12 && <div className="small strong">{part.label}</div>}
                </div>
              ))}
            </div>
            <div className="legend" style={{ marginTop: 12 }}>
              {parts.map((part) => (
                <span key={part.label}>
                  <span className="swatch" style={{ background: part.background }} />
                  {part.label} {zlGr(part.share * 100)}
                </span>
              ))}
            </div>
          </div>
        )}
      </Hero>

      <section className="card">
        <div className="card-head">
          <h2 className="serif">Stałe dochody</h2>
          <button type="button" className="button" onClick={() => (data.person.length === 0 ? navigate({ name: 'settings' }) : setEditing('new'))}>
            {data.person.length === 0 ? 'Najpierw dodaj osobę' : 'Dodaj dochód'}
          </button>
        </div>
        {data.income.length === 0 && <p className="empty">Pensje, najem i inne stałe wpływy. Każdy dochód ma swoją osobę, bo od niej zależy podatek.</p>}
        {[...data.income]
          .sort((a, b) => b.monthly - a.monthly)
          .map((income) => (
            <button type="button" className="position" key={income.id} onClick={() => setEditing(income)}>
              <span className="tile">
                <Icon name={INCOME_ICONS[income.kind]} />
              </span>
              <span className="grow">
                <span className="line-title">{income.name}</span>
                <span className="line-note">
                  {INCOME_NAMES[income.kind]}, {personName(income.personId)}
                  {income.kind === 'business' &&
                    `, ${taxFormName(income.business.tax)}, ${SOCIAL_NAMES[income.business.social.kind]}${income.business.costs > 0 ? `, koszty ${zl(income.business.costs)}` : ''}`}
                  {income.from > today && `, od ${monthYear(income.from)}`}
                  {income.to && `, do ${monthYear(income.to)}`}
                </span>
              </span>
              <span className="nowrap strong">{zl(income.monthly)} mies.</span>
              <Icon name="right" size={18} className="arrow" />
            </button>
          ))}
      </section>

      {data.person.length > 0 && <ReliefsCard tax={tax} rules={rules} gain={reliefGain} />}

      {earns && (
        <section className="card">
          <h2 className="serif" style={{ marginBottom: 14 }}>
            Skąd ta kwota
          </h2>
          <div className="row" style={{ marginBottom: 14 }}>
            <Switch on={joint} disabled={!couple} label="Rozliczacie się razem" onChange={(value) => change({ joint: value })} />
            <Switch on={settings.deductIkze} label="Odliczacie wpłaty na IKZE" onChange={(value) => change({ deductIkze: value })} />
          </div>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Rocznie</th>
                  {tax.people.map((person) => (
                    <th scope="col" className="amount" key={person.personId}>
                      {personName(person.personId)}
                    </th>
                  ))}
                  <th scope="col" className="amount">Razem</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.label} className={item.strong ? 'total' : undefined}>
                    <th scope="row">{item.label}</th>
                    {item.cells.map((cell, index) => (
                      <td className="amount" key={index}>
                        {cell}
                      </td>
                    ))}
                    <td className="amount">{item.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 14 }}>
            {tax.jointExcluded && 'Podatek liniowy i ryczałt z działalności wykluczają wspólne rozliczenie małżonków, więc liczę podatek osobno. '}
            {couple &&
              (jointGain > 0
                ? `Wspólne rozliczenie ${settings.joint ? 'oszczędza' : 'oszczędziłoby'} Wam ${zl(jointGain)}. `
                : 'Przy tych dochodach wspólne rozliczenie nic nie zmienia. ')}
            {ikzeGain > 0 && `Wpłaty na IKZE ${settings.deductIkze ? 'obniżają' : 'obniżyłyby'} podatek o ${zl(ikzeGain)}.`}
          </p>
        </section>
      )}
      <p className="small muted">
        {tax.people.some((person) => person.businessRevenue > 0) && (
          <>
            Działalność: składki liczymy za miesiące, w których działa, bez wakacji składkowych. Składkę zdrowotną liczymy od razu z całego roku.{' '}
            {lumpHealthOutdated && `Zdrowotna na ryczałcie za ${year} rok jest liczona z kwot na ${rules.business.lumpHealthYear} rok, bo nowe GUS poda w styczniu. `}
          </>
        )}
        Skala {year}: {rules.lowerRate}% do {zl(rules.threshold)} i {rules.upperRate}% powyżej, kwota zmniejszająca podatek {zl(rules.taxReduction)} na osobę. Najem prywatny:{' '}
        {String(rules.rentalLowerRate).replace('.', ',')}% do {zl(rules.rentalThreshold)} i {String(rules.rentalUpperRate).replace('.', ',')}% powyżej. Zaliczki od pensji pobiera pracodawca. Od innych dochodów nie liczymy składek.
        Ulgi liczymy z tego, co wpiszecie, i nie sprawdzamy, czy spełniacie wszystkie warunki. To szacunek, a nie porada podatkowa.
      </p>
      {editing && <IncomeForm {...(editing !== 'new' && { income: editing })} onClose={() => setEditing(null)} />}
    </div>
  );
}
