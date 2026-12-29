import { useMemo, useState } from 'react';
import { kindOf, type Asset, type AssetEvent, type AssetKind } from '../../core/model';
import { assetHistory, assetResult, eventsOf, groupOf, isPriced, netWorthHistory, newMoney, ownValueOn, priceOn, timeline, unitsOn } from '../../core/portfolio';
import { Hero, Stats } from '../components/Hero';
import { assetIcon, Icon } from '../components/icons';
import { LineChart } from '../components/LineChart';
import { BackButton, Segmented } from '../components/ui';
import { AssetEventForm, eventNames } from '../forms/AssetEventForm';
import { AssetForm } from '../forms/AssetForm';
import { describeKind, GROUP_NAMES, inCurrency, longDate, number, percent, zl, zlGr } from '../format';
import { useStore } from '../store';
import { changeText, RANGE_TEXT, RANGES, valueNote } from './Wealth';

const TIPS: Record<Asset['class'], string> = {
  property: 'Wycena zmienia się tylko wtedy, gdy ktoś ją wpisze. Raz na pół roku w zupełności wystarczy.',
  fund: 'Cenę można wpisać ręcznie albo połączyć pozycję z giełdą przyciskiem „Edytuj”. Kurs waluty pobiera się z NBP.',
  account: 'Najprościej wpisywać nowe saldo raz w miesiącu. Wpłaty i wypłaty są opcjonalne.',
  car: 'Auto traci na wartości i to normalne. Dzięki temu wykres majątku nie udaje, że jest lepiej, niż jest.',
  bond: 'To wartość przed podatkiem i przed opłatą za wcześniejszy wykup.',
  gold: 'To cena NBP. Skup zwykle płaci mniej.',
  foreign: 'Salda i wpłaty wpisujecie w walucie konta. Na złotówki przelicza je średni kurs NBP, a kantor lub bank zwykle da trochę mniej.',
  metal: 'To cena samego kruszcu z rynku światowego, podana w dolarach i przeliczona kursem NBP. Skup zwykle płaci wyraźnie mniej.',
  other: 'Wpiszcie, za ile realnie dałoby się to sprzedać. Wycena zmienia się tylko wtedy, gdy ktoś ją wpisze.',
};
const KIND_TIPS: Partial<Record<AssetKind, string>> = {
  deposit: 'Odsetki najprościej dopisać po zakończeniu lokaty, wpisując nowe saldo.',
};
const HISTORY_ROWS = 12;

export function AssetDetail({ asset, onBack }: { asset: Asset; onBack(): void }) {
  const { data, today } = useStore();
  const [range, setRange] = useState(12);
  const [editing, setEditing] = useState(false);
  const [event, setEvent] = useState<AssetEvent | 'new' | null>(null);
  const [showAll, setShowAll] = useState(false);

  const events = useMemo(() => eventsOf(data, asset.id), [data, asset.id]);
  const dates = useMemo(() => timeline(today, range), [today, range]);
  const values = useMemo(() => assetHistory(data, asset, dates), [data, asset, dates]);
  const total = useMemo(() => netWorthHistory(data, [today])[0]!.assets, [data, today]);
  const result = assetResult(asset, events, data, today);
  const added = newMoney(asset, events, data, dates[0]!);
  const names = eventNames(asset);
  const owner = data.person.find((person) => person.id === asset.personId)?.name ?? 'Wspólne';
  const unit = isPriced(asset) && asset.class !== 'fund' ? 'g' : 'szt.';

  const marks = [
    ...new Set(
      events
        .filter((item) => item.kind === 'buy' && item.date > dates[0]! && item.date <= today)
        .map((item) => dates.findIndex((date) => date >= item.date)),
    ),
  ];
  const price = priceOn(asset, events, data, today);
  const units = unitsOn(events, today);
  const subtitle = [
    ...(asset.class === 'foreign' ? [inCurrency(ownValueOn(asset, events, today), asset.currency)] : []),
    describeKind(asset),
    ...(asset.bank ? [asset.bank] : []),
    owner,
    ...(units > 0 && price && asset.class !== 'bond' ? [`${number(units)} ${unit} po ${zlGr(price.value)}`] : []),
    ...(units > 0 && asset.class === 'bond' ? [`${number(units)} ${unit} po 100 zł`] : []),
    valueNote(asset, events, data, today),
  ].join(' · ');

  const stats = [];
  if (result.cost !== null && result.gain !== null) {
    stats.push(
      { label: 'Zapłacona kwota', value: zl(result.cost), note: 'po odjęciu wypłat i sprzedaży' },
      {
        label: result.gain >= 0 ? 'Zysk' : 'Spadek wartości',
        value: zl(Math.abs(result.gain)),
        ...(result.cost > 0 && { note: `${percent((Math.abs(result.gain) / result.cost) * 100)} wpłaconej kwoty, przed podatkiem` }),
      },
    );
  }
  stats.push({ label: 'Udział w aktywach', value: percent(total ? (result.value / total) * 100 : 0), note: GROUP_NAMES[groupOf(asset)] });

  const rows = [...events].reverse();
  const visible = showAll ? rows : rows.slice(0, HISTORY_ROWS);
  const describe = (item: AssetEvent) => {
    if (item.kind === 'price') return `za 1 ${unit}`;
    if (item.units > 0) return `${number(item.units)} ${unit} po ${zlGr(item.amount / item.units)}`;
    return '';
  };

  return (
    <div className="screen">
      <BackButton onClick={onBack}>Cały majątek</BackButton>
      <Hero pattern="wealth">
        <div className="row between">
          <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
            <span className="tile" style={{ width: 52, height: 52, background: '#ffffff26' }}>
              <Icon name={assetIcon(asset)} size={28} />
            </span>
            <div>
              <h1 style={{ fontSize: 22 }}>{asset.name}</h1>
              <div style={{ fontSize: 15 }}>{subtitle}</div>
            </div>
          </div>
          <button type="button" className="hero-button" onClick={() => setEditing(true)}>
            <Icon name="pencil" size={18} />
            Edytuj
          </button>
        </div>
        <div className="hero-value serif" style={{ marginTop: 16 }}>
          {zl(result.value)}
        </div>
        <div className="hero-note">
          {added === 0 ? changeText(values[0]!, result.value) : changeText(0, result.value - values[0]!)} przez {RANGE_TEXT[range]}
          {added !== 0 && `, w tym ${zl(added)} ${added > 0 ? 'nowych wpłat' : 'po wypłatach'}`}
        </div>
        <Stats items={stats} />
      </Hero>
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="serif">Wartość w czasie</h2>
            {marks.length > 0 && <div className="small muted">Jasne kropki to zakupy i wpłaty</div>}
          </div>
          <Segmented label="Okres wykresu" value={range} options={RANGES} onChange={setRange} />
        </div>
        <LineChart label={`${asset.name}, wartość w czasie`} points={dates.map((date, index) => ({ date, value: values[index]! }))} marks={marks} />
      </section>
      <div className="split">
        <section className="card wide">
          <div className="card-head">
            <h2 className="serif">Transakcje i wyceny</h2>
            <button type="button" className="button" onClick={() => setEvent('new')}>
              Dodaj wpis
            </button>
          </div>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Co się stało</th>
                  <th scope="col" className="amount">Kwota</th>
                  <th scope="col" aria-label="Edycja" />
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td className="muted">{longDate(item.date)}</td>
                    <th scope="row">
                      {names[item.kind] ?? item.kind}
                      <div className="tiny muted">{describe(item)}</div>
                    </th>
                    <td className="amount strong">
                      {inCurrency(item.amount, item.kind === 'price' || asset.class === 'foreign' ? asset.currency : 'PLN')}
                    </td>
                    <td style={{ width: 44, padding: 0 }}>
                      <button type="button" className="icon-button" aria-label={`Edytuj wpis z ${longDate(item.date)}`} onClick={() => setEvent(item)}>
                        <Icon name="pencil" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > HISTORY_ROWS && !showAll && (
            <button type="button" className="button quiet" style={{ marginTop: 14 }} onClick={() => setShowAll(true)}>
              Pokaż całą historię ({rows.length})
            </button>
          )}
        </section>
        <section className="card soft narrow">
          <h2 className="serif" style={{ fontSize: 22, marginBottom: 8 }}>
            Warto wiedzieć
          </h2>
          <p>{KIND_TIPS[kindOf(asset)] ?? TIPS[asset.class]}</p>
        </section>
      </div>
      {editing && <AssetForm asset={asset} onClose={() => setEditing(false)} onRemoved={onBack} />}
      {event && <AssetEventForm asset={asset} {...(event !== 'new' && { event })} onClose={() => setEvent(null)} />}
    </div>
  );
}
