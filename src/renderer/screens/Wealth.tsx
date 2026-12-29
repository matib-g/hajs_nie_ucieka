import { useMemo, useRef, useState } from 'react';
import { needsType, type Asset, type AssetEvent, type Household } from '../../core/model';
import { listingOf } from '../../core/market';
import { neededSymbols } from '../../core/nbp';
import {
  accountRate, assetHistory, assetResult, debtHistory, eventsOf, groupOf, isAccount, isPriced, netWorthHistory, newMoney, ownValueOn, priceOn, timeline,
} from '../../core/portfolio';
import { instalmentsOf } from '../../core/loans';
import { Allocation, groupColor } from '../components/Allocation';
import { GrosikFace, isNight } from '../components/Grosik';
import { Hero } from '../components/Hero';
import { assetIcon, LIABILITY_ICONS } from '../components/icons';
import { LineChart } from '../components/LineChart';
import { Position, Segmented } from '../components/ui';
import { AssetForm } from '../forms/AssetForm';
import { KindsForm } from '../forms/KindsForm';
import { LiabilityForm } from '../forms/LiabilityForm';
import { dayMonth, describeKind, inCurrency, longDate, number, percent, plural, prefersStill, zl, zlGr } from '../format';
import type { Navigate } from '../App';
import { useStore } from '../store';

export const RANGES = [
  { value: 6, label: 'Pół roku' },
  { value: 12, label: 'Rok' },
  { value: 24, label: 'Dwa lata' },
];
export const RANGE_TEXT: Record<number, string> = { 6: 'pół roku', 12: 'rok', 24: 'dwa lata' };

export function changeText(from: number, to: number): string {
  const change = to - from;
  const share = from > 0 ? ` (${percent((Math.abs(change) / from) * 100)})` : '';
  return `${change < 0 ? '▼' : '▲'} ${zl(Math.abs(change))}${share}`;
}

export function valueNote(asset: Asset, events: AssetEvent[], data: Household, today: string): string {
  if (asset.class === 'bond') return 'z odsetkami do dziś';
  if (isPriced(asset)) {
    const price = priceOn(asset, events, data, today);
    if (!price) return 'brak ceny';
    const source = { manual: 'cena ręczna', quote: 'cena NBP', market: 'cena z giełdy', purchase: 'cena zakupu' }[price.source];
    return `${source}, ${dayMonth(price.date)}`;
  }
  if (asset.class === 'foreign') {
    const rate = accountRate(asset.currency, data.quote, today);
    return rate ? `kurs NBP ${number(rate.value)}, ${dayMonth(rate.date)}` : `brak kursu ${asset.currency}, spróbuję ponownie przy odświeżaniu`;
  }
  const last = events.findLast((event) => event.kind !== 'price');
  return last ? `${isAccount(asset) ? 'saldo' : 'wycena ręczna'}, ${longDate(last.date)}` : 'bez wyceny';
}

/** What the asset is, where it is and how its value is known. The icon already tells a flat from a car. */
function listNote(asset: Asset, events: AssetEvent[], data: Household, today: string): string {
  return [
    ...(['account', 'foreign', 'fund', 'metal'].includes(asset.class) ? [describeKind(asset)] : []),
    ...(asset.bank ? [asset.bank] : []),
    ...(asset.class === 'foreign' ? [inCurrency(ownValueOn(asset, events, today), asset.currency)] : []),
    valueNote(asset, events, data, today),
  ].join(' · ');
}

/** Round amounts worth celebrating on the chart. */
function milestoneFor(values: number[]): { index: number; label: string } | null {
  const last = values.at(-1)!;
  const levels = [50, 100, 250, 500, 1000, 2000, 5000, 10_000].map((thousands) => thousands * 100_000);
  const level = levels.findLast((value) => last >= value && values[0]! < value);
  if (!level) return null;
  const thousands = level / 100_000;
  const name = thousands === 500 ? 'pół miliona' : thousands >= 1000 ? `${thousands / 1000} mln` : `${thousands} tysięcy`;
  return { index: values.findIndex((value) => value >= level), label: `Pękło ${name}` };
}

const WAITING = ['Pytam o kursy…', 'Liczę drobne…', 'Sprawdzam pod kanapą…'];

function RefreshButton() {
  const { data, refreshQuotes } = useStore();
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listed = data.asset.some((asset) => listingOf(asset) !== null);
  if (!listed && neededSymbols(data.asset).length === 0) return null;

  const refresh = async () => {
    setBusy(true);
    let step = 0;
    setText(WAITING[0]!);
    const timer = setInterval(() => setText(WAITING[++step % WAITING.length]!), 900);
    const [ok] = await Promise.all([refreshQuotes(), new Promise((resolve) => setTimeout(resolve, 1200))]);
    clearInterval(timer);
    setBusy(false);
    setText(ok ? 'Wszystko aktualne' : 'Spróbuj później');
    setTimeout(() => setText(null), 3000);
  };
  return (
    <button type="button" className="hero-button" style={{ minWidth: 240 }} disabled={busy} aria-live="polite" onClick={() => void refresh()}>
      <span className={busy ? 'coin flipping' : 'coin'} aria-hidden="true" />
      {text ?? 'Odśwież notowania'}
    </button>
  );
}

const ESCAPE_TIME = 1900;

/** Grosik runs away when clicked and has something to say only once he is back. */
function TalkingGrosik({ greeting, lines }: { greeting: string | null; lines: string[] }) {
  const [line, setLine] = useState(-1);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const asleep = isNight() && line < 0;
  const speech = running ? null : line >= 0 ? lines[line % lines.length] : asleep ? 'Ciii, śpię. Hajs jest na miejscu.' : greeting;
  const poke = () => {
    if (running) return;
    setLine((current) => current + 1);
    if (prefersStill()) return;
    setRunning(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setRunning(false), ESCAPE_TIME);
  };
  return (
    <div className="row" style={{ flexWrap: 'nowrap' }}>
      <div className="speech" aria-live="polite">
        {speech && <div className="bubble">{speech}</div>}
      </div>
      <button type="button" className={running ? 'grosik running' : 'grosik'} aria-label="Zagadaj do Grosika" onClick={poke}>
        <span className="breathe">
          <GrosikFace asleep={asleep} />
        </span>
      </button>
    </div>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 5 || hour >= 18 ? 'Dobry wieczór' : 'Dzień dobry';
}

/** `onGuide` is missing while Grosik already guides the family at the bottom of the window. */
export function Wealth({ navigate, onGuide }: { navigate: Navigate; onGuide?: (() => void) | undefined }) {
  const { data, today } = useStore();
  const [range, setRange] = useState(12);
  const [adding, setAdding] = useState<'asset' | 'debt' | 'kinds' | null>(null);

  const dates = useMemo(() => timeline(today, range), [today, range]);
  const history = useMemo(() => netWorthHistory(data, dates), [data, dates]);
  const assets = useMemo(
    () =>
      data.asset
        .map((asset) => {
          const events = eventsOf(data, asset.id);
          const values = assetHistory(data, asset, [dates[0]!, today]);
          return { asset, events, before: values[0]!, value: assetResult(asset, events, data, today).value };
        })
        .sort((a, b) => b.value - a.value),
    [data, dates, today],
  );
  const debts = useMemo(
    () =>
      data.liability
        .map((liability) => {
          const [before, value] = debtHistory(liability, [dates[0]!, today]);
          const next = instalmentsOf(liability).find((row) => row.date > today);
          return { liability, before: before!, value: value!, next };
        })
        .sort((a, b) => b.value - a.value),
    [data, dates, today],
  );

  const now = history.at(-1)!;
  const start = history[0]!;
  const unsorted = data.asset.filter(needsType);
  const empty = data.asset.length === 0 && data.liability.length === 0;
  const step = now.net >= 100_000_000 ? 10_000_000 : now.net >= 10_000_000 ? 5_000_000 : 1_000_000;
  const target = (Math.floor(now.net / step) + 1) * step;
  const welcome = 'Cześć, jestem Grosik. Dodaj pierwsze aktywo, a policzę resztę.';
  const lines = empty
    ? [welcome]
    : [
        'Spokojnie, nigdzie nie uciekam.',
        `Do ${zl(target)} brakuje ${zl(target - now.net)}.`,
        ...(debts[0] ? [`Największy dług to „${debts[0].liability.name}”: ${zl(debts[0].value)}.`] : []),
        `W ciągu ostatnich miesięcy (${RANGE_TEXT[range]}) majątek zmienił się o ${zl(now.net - start.net)}.`,
      ];

  return (
    <div className="screen">
      <Hero pattern="wealth">
        <div className="row between">
          <div style={{ fontSize: 18, fontWeight: 500 }}>{greeting()}</div>
          <RefreshButton />
        </div>
        <div className="row between" style={{ alignItems: 'flex-end', marginTop: 26 }}>
          <div>
            <h1>Majątek netto</h1>
            <div className="hero-value serif" data-testid="net-worth">
              {zl(now.net)}
            </div>
            {!empty && (
              <div className="hero-note">
                {changeText(start.net, now.net)} przez {RANGE_TEXT[range]}
              </div>
            )}
          </div>
          {onGuide && <TalkingGrosik greeting={empty ? welcome : null} lines={lines} />}
        </div>
      </Hero>

      {!empty && (
        <>
          <section className="card">
            <div className="card-head">
              <h2 className="serif">Jak rósł majątek</h2>
              <Segmented label="Okres wykresu" value={range} options={RANGES} onChange={setRange} />
            </div>
            <LineChart
              label="Majątek netto w czasie"
              points={history.map((point) => ({ date: point.date, value: point.net }))}
              milestone={milestoneFor(history.map((point) => point.net))}
            />
          </section>
          {unsorted.length > 0 && (
            <section className="card soft row between">
              <p style={{ flex: '1 1 320px' }}>
                {plural(unsorted.length, 'pozycja czeka', 'pozycje czekają', 'pozycji czeka')} na wybór rodzaju: lokata czy konto, ETF czy akcje. Podział majątku będzie wtedy dokładniejszy.
              </p>
              <button type="button" className="button" onClick={() => setAdding('kinds')}>
                Wybierz rodzaje
              </button>
            </section>
          )}
          {now.assets > 0 && <Allocation items={assets.map(({ asset, value }) => ({ name: asset.name, class: asset.class, type: asset.type, value }))} />}
        </>
      )}

      {empty && onGuide && (
        <section className="card soft row between">
          <p>Nie wiecie, od czego zacząć? Grosik przejdzie z Wami przez wszystko krok po kroku.</p>
          <button type="button" className="button" onClick={onGuide}>
            Wpisuj z Grosikiem
          </button>
        </section>
      )}

      <div className="columns">
        <section className="card">
          <div className="card-head">
            <h2 className="serif">Mamy</h2>
            <h2 className="serif">{zl(now.assets)}</h2>
          </div>
          {assets.length === 0 && <p className="empty">Tu pojawią się konta, lokaty, ETF-y, akcje, obligacje, kruszce, nieruchomości, samochody i inne cenne rzeczy.</p>}
          {assets.map(({ asset, events, before, value }) => (
            <Position
              key={asset.id}
              icon={assetIcon(asset)}
              tint={`color-mix(in srgb, ${groupColor(groupOf(asset))} 26%, var(--card))`}
              name={asset.name}
              note={listNote(asset, events, data, today)}
              value={zl(value)}
              change={before === 0 || newMoney(asset, events, data, dates[0]!) !== 0 ? changeText(0, value - before) : changeText(before, value)}
              onOpen={() => navigate({ name: 'asset', id: asset.id })}
            />
          ))}
          <button type="button" className="button quiet" style={{ marginTop: 14 }} onClick={() => setAdding('asset')}>
            Dodaj aktywo
          </button>
        </section>
        <section className="card">
          <div className="card-head">
            <h2 className="serif">Jesteśmy winni</h2>
            <h2 className="serif">{zl(now.debts)}</h2>
          </div>
          {debts.length === 0 && <p className="empty">Tu pojawią się kredyty i leasingi. Oby jak najkrócej.</p>}
          {debts.map(({ liability, before, value, next }) => (
            <Position
              key={liability.id}
              icon={LIABILITY_ICONS[liability.kind]}
              name={liability.name}
              note={next ? `następna rata ${zlGr(next.payment)}` : 'spłacone'}
              value={zl(value)}
              change={changeText(before, value)}
              onOpen={() => navigate({ name: 'debt', id: liability.id })}
            />
          ))}
          <button type="button" className="button quiet" style={{ marginTop: 14 }} onClick={() => setAdding('debt')}>
            Dodaj zobowiązanie
          </button>
        </section>
      </div>
      {adding === 'kinds' && <KindsForm assets={unsorted} onClose={() => setAdding(null)} />}
      {adding === 'asset' && <AssetForm onClose={() => setAdding(null)} />}
      {adding === 'debt' && <LiabilityForm onClose={() => setAdding(null)} />}
    </div>
  );
}
