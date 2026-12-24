import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { yearOf } from '../../core/dates';
import { parseDecimal, parseMoney } from '../../core/money';
import { breakEven, DEFAULT_ASSUMPTIONS, inTodaysMoney, isSteady, MAX_YEARS, simulate, simulationOptions, type Assumptions, type Kind, type Option, type Outcome } from '../../core/simulation';
import { GrosikFace } from '../components/Grosik';
import { Hero, Stats } from '../components/Hero';
import { Icon, type IconName } from '../components/icons';
import { Switch, TextField } from '../components/ui';
import { amountText, number, plural, prefersStill, zl } from '../format';
import { useStore } from '../store';

type Rate = Exclude<keyof Assumptions, 'okiExempt'>;

/** What the user typed. App keeps it while other screens are open; it is never saved. */
export interface Scenario {
  amount: string;
  years: number;
  /** Null until the user changes the default selection. */
  selected: string[] | null;
  rates: Record<Rate, string>;
  okiExempt: boolean;
  /** The results already seen at the finish line. Any other result waits for its own race. */
  finished: string | null;
}

const RATES: { key: Rate; label: string; hint: string; min: number; max: number }[] = [
  { key: 'fund', label: 'Wzrost ETF-u, % rocznie', hint: 'Po kosztach funduszu. Może być ujemny.', min: -20, max: 40 },
  { key: 'gold', label: 'Wzrost ceny złota, % rocznie', hint: 'Może być ujemny.', min: -20, max: 40 },
  { key: 'goldCost', label: 'Kupno i sprzedaż złota, %', hint: 'Różnica między ceną zakupu i skupu.', min: 0, max: 50 },
  { key: 'bonds', label: 'Obligacje skarbowe, % rocznie', hint: 'EDO: inflacja + 2% od drugiego roku.', min: 0, max: 40 },
  { key: 'savings', label: 'Konto oszczędnościowe, % rocznie', hint: 'Trafiają tu też wolne raty i zwrot podatku.', min: 0, max: 40 },
  { key: 'inflation', label: 'Inflacja, % rocznie', hint: 'Przelicza wynik na dzisiejsze pieniądze.', min: 0, max: 40 },
];

const defaultRates = () => Object.fromEntries(RATES.map(({ key }) => [key, number(DEFAULT_ASSUMPTIONS[key])])) as Scenario['rates'];

export const newScenario = (): Scenario => ({
  amount: amountText(5_000_000),
  years: 10,
  selected: null,
  rates: defaultRates(),
  okiExempt: DEFAULT_ASSUMPTIONS.okiExempt,
  finished: null,
});

const NAMES: Record<Exclude<Kind, 'loan'>, string> = {
  ike: 'ETF na IKE',
  ikze: 'ETF na IKZE',
  oki: 'ETF na OKI',
  fund: 'ETF na zwykłym koncie',
  bonds: 'Obligacje skarbowe',
  gold: 'Złoto',
  savings: 'Konto oszczędnościowe',
};
const ICONS: Record<Kind, IconName> = { loan: 'percent', ike: 'shield', ikze: 'shield', oki: 'shield', fund: 'chart', bonds: 'paper', gold: 'gold', savings: 'wallet' };

const nameOf = (option: Option) => (option.kind === 'loan' ? `Nadpłata: ${option.loan!.name}` : NAMES[option.kind]);

/** The examples from the original idea: an overpayment, a fund on IKE and gold. */
function defaultSelection(options: Option[]): string[] {
  const loans = options.filter((option) => option.kind === 'loan').slice(0, 2);
  const has = (key: string) => options.some((option) => option.key === key);
  return [...loans.map((option) => option.key), has('ike') ? 'ike' : 'fund', 'gold', ...(loans.length === 0 ? ['savings'] : [])];
}

function rateOf(text: string, { min, max }: { min: number; max: number }): number | null {
  const value = parseDecimal(text.replace('%', '').replace('−', '-'));
  return value === null || value < min || value > max ? null : value;
}

/** Room for the digits as they are typed. Spaces and the comma are narrower. */
function fieldWidth(text: string): number {
  const digits = text.replace(/\D/g, '').length;
  return Math.min(8, Math.max(1.5, digits * 0.58 + (text.length - digits) * 0.28)) + 0.25;
}

interface Result extends Outcome {
  option: Option;
  name: string;
}

const RACE_TIME = 1800;

interface RaceProps {
  years: number;
  amount: number;
  /** In a fixed order, so that the lanes do not give the winner away. */
  results: Result[];
  valueAt(key: string, year: number): number;
  /** Whether the results are already known. */
  finished: boolean;
  onFinish(): void;
}

function Race({ years, amount, results, valueAt, finished, onFinish }: RaceProps) {
  /** The year being shown, or null when nobody is running. */
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => {
    if (year === null) return;
    const timer = setTimeout(() => {
      setYear(year < years ? year + 1 : null);
      if (year === years) onFinish();
    }, RACE_TIME / (years + 1));
    return () => clearTimeout(timer);
  }, [year, years, onFinish]);

  const racing = year !== null;
  const waiting = !racing && !finished;
  const still = prefersStill();
  const card = useRef<HTMLElement>(null);
  const start = () => {
    if (still) return onFinish();
    // The button can be visible while the lanes are still below the window.
    card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    setYear(0);
  };
  const lanes = results.map((result) => ({ ...result, now: racing ? valueAt(result.key, year) : result.value }));
  const longest = Math.max(amount, ...results.map((result) => result.value));
  const leader = lanes.reduce((best, lane) => (lane.now > best.now ? lane : best), lanes[0]!);
  const width = (value: number) => `${(Math.max(0, value) / longest) * 100}%`;

  return (
    <section className="card" aria-label="Wyścig" ref={card}>
      <div className="card-head">
        <h2 className="serif">{waiting ? 'Gotowi do startu' : year === 0 ? 'Start!' : `${racing ? 'Po' : 'Na mecie po'} ${plural(year ?? years, 'roku', 'latach', 'latach')}`}</h2>
        {(waiting || !still) && (
          <button type="button" className="button" disabled={racing} onClick={start}>
            {finished ? 'Puść jeszcze raz' : 'Puść wyścig'}
          </button>
        )}
      </div>
      <div className="legend" style={{ marginBottom: 14 }}>
        <span>
          <span className="swatch" style={{ background: 'var(--stake)' }} />
          Włożona kwota
        </span>
        <span>
          <span className="swatch" style={{ background: 'var(--accent)' }} />
          Zysk po podatkach i kosztach
        </span>
      </div>
      <div className="lanes">
        {lanes.map((lane) => {
          const gain = Math.max(0, lane.now - amount);
          return (
            <div className="lane" key={lane.key} data-testid="lane">
              <span className="lane-name">
                <Icon name={ICONS[lane.option.kind]} />
                <span>{lane.name}</span>
              </span>
              <span className="lane-track" title={waiting ? undefined : `${lane.name}: ${zl(lane.now)}, ${lane.now >= amount ? 'zysk' : 'strata'} ${zl(Math.abs(lane.now - amount))}`}>
                <span className="lane-room">
                  {!waiting && <span className={gain > 0 ? 'lane-stake' : 'lane-stake alone'} style={{ width: width(Math.min(amount, lane.now)) }} />}
                  {!waiting && gain > 0 && <span className="lane-gain" style={{ width: width(gain) }} />}
                  <span className="lane-runner" style={{ left: waiting ? 0 : width(lane.now) }}>
                    {!waiting && lane.key === leader.key ? (
                      <span className={racing ? 'grosik racing' : 'grosik hopping'} key={String(racing)}>
                        <GrosikFace />
                      </span>
                    ) : (
                      <span className="coin" />
                    )}
                  </span>
                </span>
              </span>
              <strong className="lane-value">{waiting ? '?' : zl(lane.now)}</strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Simulation({ scenario, onChange }: { scenario: Scenario; onChange: Dispatch<SetStateAction<Scenario>> }) {
  const { data, today } = useStore();
  const { years, rates, okiExempt } = scenario;
  const change = (patch: Partial<Scenario>) => onChange((current) => ({ ...current, ...patch }));
  const thisYear = yearOf(today);

  const options = useMemo(() => simulationOptions(data, today), [data, today]);
  const selected = scenario.selected ?? defaultSelection(options);
  const parsed = parseMoney(scenario.amount);
  const amount = parsed !== null && parsed > 0 && parsed <= 1e13 ? parsed : null;
  const assumptions = useMemo(() => {
    const values = RATES.map((rate) => [rate.key, rateOf(rates[rate.key], rate)] as const);
    if (values.some(([, value]) => value === null)) return null;
    return { ...(Object.fromEntries(values) as Record<Rate, number>), okiExempt };
  }, [rates, okiExempt]);
  const simulation = useMemo(() => (amount && assumptions ? simulate(data, today, amount, assumptions) : null), [data, today, amount, assumptions]);

  const lanes: Result[] = simulation
    ? options.filter((option) => selected.includes(option.key)).map((option) => ({ ...simulation.run(option.key, years), option, name: nameOf(option) }))
    : [];
  const results = lanes.toSorted((a, b) => b.value - a.value);
  const outcome = JSON.stringify([amount, years, assumptions, lanes.map(({ key, value }) => [key, value])]);
  const finished = scenario.finished === outcome;
  const finish = useCallback(() => onChange((current) => ({ ...current, finished: outcome })), [onChange, outcome]);
  const best = results[0];
  const steady = results.find((result) => isSteady(result.option.kind));
  const risky = results.filter((result) => !isSteady(result.option.kind));
  const withRefund = results.some((result) => result.refund !== 0);

  const toggle = (key: string) => change({ selected: selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key] });
  const period = plural(years, 'rok', 'lata', 'lat');

  const explain = ({ option, rest, early, refund, nextLoans }: Result): string => {
    const inside = amount! - rest;
    const split = (account: string) => {
      const renewed = `1 stycznia limit rusza od nowa.`;
      if (inside === 0) return `Limit na ${thisYear} rok jest wykorzystany, więc całość trafia na zwykłe konto. ${renewed}`;
      return rest > 0 ? `Na ${account} mieści się w tym roku ${zl(inside)}, a ${zl(rest)} trafia na zwykłe konto. ${renewed}` : `Całość mieści się w limicie na ${thisYear} rok.`;
    };
    switch (option.kind) {
      case 'loan':
        return `${rest > 0 ? `${zl(inside)} zamyka kredyt. Zostaje ${zl(rest)}. To i wolne raty` : 'Krótszy okres spłaty. Wolne raty'} ${
          nextLoans.length > 0 ? `nadpłacają potem: ${nextLoans.join(', ')}, a na końcu ` : ''
        }trafiają na konto oszczędnościowe.`;
      case 'ike':
        return `${split('IKE')}${inside > 0 ? ` Bez podatku przy wypłacie po 60. roku życia. Przy wcześniejszym zwrocie zostanie ${zl(early!)}.` : ''}`;
      case 'ikze':
        return `${split('IKZE')}${
          inside > 0
            ? ` Wypłata po 65. roku życia z podatkiem 10%. Przy wcześniejszym zwrocie zostanie około ${zl(early!)}.${refund === 0 ? ' Bez podatku od dochodów nie ma czego odliczyć.' : ''}`
            : ''
        }`;
      case 'oki':
        return `Podatek co roku od wartości, także po stracie.${thisYear < simulation!.okiYear ? ` OKI rusza 1 stycznia ${simulation!.okiYear}.` : ''}`;
      case 'fund':
        return 'Podatek 19% od zysku przy sprzedaży.';
      case 'bonds':
        return years % 10 === 0 ? 'Podatek 19% od odsetek przy wykupie po 10 latach.' : 'Podatek 19% od odsetek i opłata za wykup przed upływem 10 lat.';
      case 'gold':
        return 'Fizyczne złoto. Sprzedaż po pół roku jest bez podatku.';
      case 'savings':
        return 'Podatek 19% od odsetek, pobierany od razu.';
    }
  };

  return (
    <div className="screen">
      <Hero pattern="simulation">
        <h1>Co się stanie z wolną kwotą</h1>
        <label className="hero-amount hero-value serif">
          Mam
          <input
            aria-label="Kwota w złotych"
            inputMode="decimal"
            value={scenario.amount}
            aria-invalid={amount === null || undefined}
            style={{ width: `${fieldWidth(scenario.amount)}em` }}
            onChange={(event) => change({ amount: event.target.value })}
            onBlur={() => amount && change({ amount: amountText(amount) })}
          />
          zł
        </label>
        <label className="hero-years">
          <span>
            Na jak długo: <strong>{period}</strong>
          </span>
          <input type="range" min={1} max={MAX_YEARS} value={years} aria-valuetext={period} onChange={(event) => change({ years: Number(event.target.value) })} />
        </label>
        <div aria-live="polite">
          {best && assumptions ? (
            <Stats
              items={
                finished
                  ? [
                      { label: 'Najwięcej zostaje', value: zl(best.value), note: best.name },
                      { label: best.value >= amount! ? 'Zysk po podatkach i kosztach' : 'Strata', value: zl(Math.abs(best.value - amount!)), note: `po ${plural(years, 'roku', 'latach', 'latach')}` },
                      { label: 'W dzisiejszych pieniądzach', value: zl(inTodaysMoney(best.value, assumptions.inflation, years)), note: `przy inflacji ${number(assumptions.inflation)}%` },
                    ]
                  : [
                      { label: 'Najwięcej zostaje', value: '?', note: 'okaże się na mecie' },
                      { label: 'Zysk po podatkach i kosztach', value: '?', note: `po ${plural(years, 'roku', 'latach', 'latach')}` },
                      { label: 'W dzisiejszych pieniądzach', value: '?', note: `przy inflacji ${number(assumptions.inflation)}%` },
                    ]
              }
            />
          ) : (
            <div className="hero-note">
              {amount === null ? 'Wpisz kwotę, na przykład 50 000.' : assumptions === null ? 'Popraw założenia na dole strony, a policzę wynik.' : 'Zaznacz niżej choć jedną możliwość.'}
            </div>
          )}
        </div>
      </Hero>

      <section className="card">
        <h2 className="serif" style={{ marginBottom: 14 }}>
          Co porównujemy
        </h2>
        <div className="chips" role="group" aria-label="Możliwości">
          {options.map((option) => (
            <button type="button" className="chip" key={option.key} aria-pressed={selected.includes(option.key)} onClick={() => toggle(option.key)}>
              <Icon name={ICONS[option.kind]} size={20} />
              {nameOf(option)}
            </button>
          ))}
        </div>
        {!options.some((option) => option.kind === 'ike') && (
          <p className="small muted" style={{ marginTop: 12 }}>
            Nie znam jeszcze limitów IKE i IKZE na {thisYear} rok, dlatego nie ma ich na liście.
          </p>
        )}
      </section>

      {simulation && best && (
        <Race
          key={outcome}
          years={years}
          amount={amount!}
          results={lanes}
          valueAt={(key, year) => simulation.run(key, year).value}
          finished={finished}
          onFinish={finish}
        />
      )}
      {simulation && best && finished && (
        <>
          <section className="card soft">
            <h2 className="serif" style={{ marginBottom: 8 }}>
              Kiedy ryzyko się opłaca
            </h2>
            {steady && risky.length > 0 ? (
              <>
                <p>
                  {steady.name} daje {zl(steady.value)} i nie zależy od cen na giełdzie. Żeby to dogonić przez {period}, cena musi rosnąć co roku średnio o:
                </p>
                {risky.map((result) => {
                  const needed = breakEven(simulation, result.key, years, steady.value);
                  const assumed = assumptions![result.option.kind === 'gold' ? 'gold' : 'fund'];
                  return (
                    <div className="line" key={result.key}>
                      <span className="grow">
                        <span className="line-title">{result.name}</span>
                        <span className="line-note">
                          Zakładasz {number(assumed)}%{needed !== null && (assumed >= needed ? ', więc ryzyko się opłaca, jeśli założenie się sprawdzi.' : ', więc to za mało.')}
                        </span>
                      </span>
                      <strong className="serif nowrap" style={{ fontSize: 24 }} data-testid={`break-even-${result.key}`}>
                        {needed === null ? 'poza zasięgiem' : `${number(needed, 1)}%`}
                      </strong>
                    </div>
                  );
                })}
              </>
            ) : (
              <p>
                {steady
                  ? 'Zaznacz też ETF albo złoto, a policzę, jak szybko muszą rosnąć, żeby wygrać.'
                  : 'Zaznacz też nadpłatę, obligacje albo konto, a policzę, jak szybko ETF i złoto muszą rosnąć, żeby wygrać.'}
              </p>
            )}
          </section>

          <section className="card">
            <h2 className="serif" style={{ marginBottom: 10 }}>
              Skąd te kwoty
            </h2>
            <div className="table-scroll">
              <table className="table simulation-table">
                <thead>
                  <tr>
                    <th scope="col">Możliwość</th>
                    <th scope="col" className="amount">Zysk</th>
                    {withRefund && <th scope="col" className="amount">Zwrot podatku</th>}
                    <th scope="col" className="amount">Podatki i koszty</th>
                    <th scope="col" className="amount">Zostaje</th>
                    <th scope="col" className="amount">W dzisiejszych pieniądzach</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => (
                    <tr key={result.key}>
                      <th scope="row">
                        <span className="line-title">{result.name}</span>
                        <span className="line-note">{explain(result)}</span>
                      </th>
                      <td className="amount">{zl(result.growth)}</td>
                      {withRefund && <td className="amount">{result.refund ? zl(result.refund) : '–'}</td>}
                      <td className="amount">{result.costs ? zl(-result.costs) : '–'}</td>
                      <td className="amount strong">{zl(result.value)}</td>
                      <td className="amount muted">{zl(inTodaysMoney(result.value, assumptions!.inflation, years))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-head">
          <h2 className="serif">Założenia</h2>
          <button type="button" className="button quiet" onClick={() => change({ rates: defaultRates(), okiExempt: DEFAULT_ASSUMPTIONS.okiExempt })}>
            Przywróć początkowe
          </button>
        </div>
        <p className="muted" style={{ marginBottom: 16 }}>
          Nikt nie zna przyszłych cen. To punkt wyjścia, więc wpisz własne wartości i puść wyścig.
        </p>
        <div className="assumptions">
          {RATES.map((rate) => (
            <TextField
              key={rate.key}
              label={rate.label}
              type="money"
              value={rates[rate.key]}
              hint={rate.hint}
              error={rateOf(rates[rate.key], rate) === null ? `Wpisz liczbę od ${number(rate.min)} do ${rate.max}.` : undefined}
              onChange={(value) => change({ rates: { ...rates, [rate.key]: value } })}
            />
          ))}
        </div>
        <div style={{ marginTop: 18 }}>
          <Switch on={okiExempt} label="ETF na OKI korzysta ze zwolnienia. Globalny ETF nie spełnia warunków" onChange={(value) => change({ okiExempt: value })} />
        </div>
      </section>
      <p className="small muted">
        To symulacja, a nie porada inwestycyjna ani podatkowa. ETF i złoto mogą stracić na wartości.
        {simulation && ` Podatki liczymy przez cały okres według zasad z ${simulation.taxYear} roku.`} Niczego tu nie zapisujemy.
      </p>
    </div>
  );
}
