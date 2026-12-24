import { useId, useState } from 'react';
import type { FoundListing } from '../../core/market';
import type { Listing } from '../../core/model';
import type { ErrorCode } from '../../shared';
import { Icon } from '../components/icons';
import { TextField } from '../components/ui';
import { dayMonth, number } from '../format';
import { ERROR_TEXT, useStore } from '../store';

/** London prices many funds in pence, so the app has to say which hundredth it shows. */
const unitOf = (listing: Listing) => (listing.currency === 'GBX' ? 'pensów' : listing.currency);

const priceText = (found: FoundListing) =>
  found.price === null ? unitOf(found) : `${number(found.price, 4)} ${unitOf(found)}${found.date ? `, ${dayMonth(found.date)}` : ''}`;

/** Connects a fund or a share with its price on an exchange. Tells its name too, when it was found by searching. */
export function ListingPicker({ value, onChange }: { value: Listing | null; onChange(listing: Listing | null, name?: string): void }) {
  const { market, phase, searchListings } = useStore();
  const labelId = useId();
  const [text, setText] = useState('');
  const [found, setFound] = useState<FoundListing[] | null>(null);
  const [problem, setProblem] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (busy || !text.trim()) return;
    setBusy(true);
    setProblem(null);
    const reply = await searchListings(text);
    setBusy(false);
    setFound(reply.ok ? reply.value : null);
    if (!reply.ok) setProblem(reply.error);
  };

  if (value) {
    return (
      <div className="line" style={{ borderBottom: 0 }}>
        <span className="grow">
          <span className="line-title">{value.symbol}</span>
          <span className="line-note">
            {market.source === 'none' ? 'Na tym komputerze ceny wpisuje się ręcznie' : 'Cena z giełdy pobiera się raz dziennie'}
          </span>
        </span>
        <button type="button" className="button quiet" onClick={() => onChange(null)}>
          Odłącz
        </button>
      </div>
    );
  }
  if (market.source === 'none') {
    return (
      <p className="small muted">
        {phase === 'demo'
          ? 'We własnym portfelu cena z giełdy może pobierać się sama.'
          : 'Cenę wpisujecie ręcznie. Może też pobierać się sama z Yahoo albo EODHD, co włączycie w Ustawieniach.'}
      </p>
    );
  }
  return (
    <div role="group" aria-labelledby={labelId}>
      <div id={labelId} className="small muted" style={{ marginBottom: 8 }}>
        Połącz z giełdą, a cena będzie pobierać się sama
      </div>
      <div
        className="fields"
        style={{ alignItems: 'flex-end' }}
        onKeyDown={(event) => {
          // Enter would otherwise save the whole form.
          if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
          event.preventDefault();
          void search();
        }}
      >
        <TextField label="Nazwa spółki lub ETF-u, symbol albo ISIN" className="wide" value={text} onChange={setText} />
        <button type="button" className="button quiet" disabled={busy} onClick={() => void search()}>
          {busy ? 'Szukam…' : 'Szukaj'}
        </button>
      </div>
      <div aria-live="polite">
        {problem && <div className="message error">{problem === 'market-refused' ? 'Źródło cen nie umie na to odpowiedzieć. Spróbujcie symbolu albo numeru ISIN.' : ERROR_TEXT[problem]}</div>}
        {found?.length === 0 && <p className="empty">Nic nie znalazłem. Spróbujcie symbolu albo numeru ISIN z rachunku maklerskiego.</p>}
      </div>
      {found && found.length > 0 && (
        <div className="found">
          {found.map((item) => (
            <button key={item.symbol} type="button" className="position" onClick={() => onChange({ symbol: item.symbol, currency: item.currency }, item.name)}>
              <span className="grow">
                <span className="line-title">{item.name}</span>
                <span className="line-note">{item.symbol}</span>
              </span>
              <span className="right nowrap small">{priceText(item)}</span>
              <Icon name="right" size={18} className="arrow" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
