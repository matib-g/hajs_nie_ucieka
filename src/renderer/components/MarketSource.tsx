import { useId, useState } from 'react';
import type { MarketSource as Source } from '../../core/market';
import { MarketKeyForm } from '../forms/MarketKeyForm';
import { useStore } from '../store';

const OPTIONS: { value: Source; label: string; note: string }[] = [
  { value: 'none', label: 'Wpisuję ręcznie', note: 'Nic nie trzeba zakładać. Cenę dodaje się na ekranie aktywa.' },
  {
    value: 'yahoo',
    label: 'Yahoo Finance',
    note: 'Bez konta i klucza. To źródło nieoficjalne: regulamin Yahoo nie pozwala programom pobierać cen bez zgody, więc może przestać działać.',
  },
  { value: 'eodhd', label: 'EODHD', note: 'Z darmowym kontem i kluczem. Pozwala na 20 zapytań dziennie, po jednym na każdą pozycję.' },
];

/** The choice belongs to this computer, not to the whole family. */
export function MarketSource() {
  const { market, phase, chooseMarket, refreshQuotes } = useStore();
  const name = useId();
  const [addingKey, setAddingKey] = useState(false);

  const choose = async (source: Source, key: string | null = null) => {
    const saved = await chooseMarket(source, key);
    if (saved && source !== 'none') void refreshQuotes();
    return saved;
  };
  return (
    <>
      <fieldset className="choices" disabled={phase === 'demo'}>
        <legend>Ceny ETF-ów, akcji, srebra, platyny i palladu</legend>
        {OPTIONS.map(({ value, label, note }) => (
          <label key={value} className="choice">
            <input
              type="radio"
              name={name}
              checked={market.source === value}
              onChange={() => (value === 'eodhd' && !market.hasKey ? setAddingKey(true) : void choose(value))}
            />
            <span>
              <span className="line-title">{label}</span>
              <span className="line-note">{note}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {market.source !== 'none' && (
        <p className="small muted">Ceny pobierają się raz dziennie. Źródło widzi symbole, o które pyta aplikacja, ale nie kwoty ani liczbę sztuk.</p>
      )}
      {phase === 'demo' && <p className="small muted">W demo ceny są zmyślone. Źródło wybierzecie we własnym portfelu.</p>}
      {market.hasKey && market.source === 'eodhd' && (
        <button type="button" className="button quiet" style={{ marginTop: 12 }} onClick={() => setAddingKey(true)}>
          Zmień klucz EODHD
        </button>
      )}
      {addingKey && <MarketKeyForm onSave={(key) => choose('eodhd', key)} onClose={() => setAddingKey(false)} />}
    </>
  );
}
