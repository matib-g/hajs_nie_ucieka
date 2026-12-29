import { useState } from 'react';
import type { AnyEntity, AssetKind, EntityType, Expense, Listing } from '../../core/model';
import type { Conflict } from '../../storage/changes';
import { CATEGORY_NAMES, KIND_NAMES, longDate, plural, zlGr } from '../format';
import { ERROR_TEXT, useStore } from '../store';
import { MoveNotices } from './MoveWallet';
import { Dialog } from './ui';
import { describeBusiness, type BusinessTerms } from '../business';

const TYPE_NAMES: Record<EntityType, string> = {
  person: 'Osoba',
  asset: 'Aktywo',
  assetEvent: 'Wpis w historii aktywa',
  quote: 'Notowanie',
  liability: 'Zobowiązanie',
  income: 'Dochód',
  expense: 'Wydatek',
  limit: 'Limit wydatków',
  paymentMark: 'Oznaczenie płatności',
  contribution: 'Wpłata na IKE lub IKZE',
  goal: 'Cel',
  goalEntry: 'Wpłata lub wypłata z celu',
  taxSettings: 'Ustawienia podatku',
  child: 'Ulga na dziecko',
  zeroTax: 'Zerowy PIT',
  deduction: 'Wydatek do odliczenia od dochodu',
};

const FIELD_NAMES: Record<string, string> = {
  name: 'nazwa', amount: 'kwota', monthly: 'miesięcznie', date: 'data', units: 'jednostki', category: 'kategoria',
  every: 'powtarzanie co ile miesięcy', until: 'koniec', from: 'od', to: 'do', paid: 'zapłacone', joint: 'wspólne rozliczenie',
  deductIkze: 'odliczenie IKZE', kind: 'rodzaj', account: 'konto', firstPayment: 'pierwsza rata', loan: 'warunki kredytu', lease: 'warunki leasingu',
  target: 'kwota celu', due: 'termin', closed: 'zakończony', assetIds: 'aktywa', listing: 'notowanie', type: 'rodzaj', bank: 'bank', currency: 'waluta',
  birthDate: 'data urodzenia', parentIds: 'liczba rodziców', studyUntil: 'uczy się do', disabled: 'orzeczenie o niepełnosprawności', firstYear: 'pierwszy rok', year: 'rok',
};
const MONEY = new Set(['amount', 'monthly', 'target']);

/** Only the fields that differ, because the rest does not help to choose. */
function differences(conflict: Conflict, data: AnyEntity): string[] {
  const others = conflict.versions.map((version) => version.data as Record<string, unknown> | null);
  return Object.entries(data)
    .filter(([key, value]) => others.some((other) => other && JSON.stringify(other[key]) !== JSON.stringify(value)))
    .map(([key, value]) => {
      const label = FIELD_NAMES[key] ?? key;
      if (value === null) return `${label}: brak`;
      if (MONEY.has(key)) return `${label}: ${zlGr(value as number)}`;
      if (typeof value === 'boolean') return `${label}: ${value ? 'tak' : 'nie'}`;
      if (Array.isArray(value)) return `${label}: ${value.length}`;
      if (key === 'type') return `${label}: ${KIND_NAMES[value as AssetKind]}`;
      if (key === 'listing') return `${label}: ${(value as Listing).symbol}`;
      if (key === 'business') return `warunki działalności: ${describeBusiness(value as BusinessTerms)}`;
      if (typeof value === 'object') return describeTerms(label, value);
      return `${label}: ${String(value)}`;
    });
}

function describeTerms(label: string, value: object): string {
  const terms = value as { principal?: number; months?: number; instalment?: number; overpayments?: unknown[] };
  const parts = [
    terms.principal !== undefined && zlGr(terms.principal),
    terms.instalment !== undefined && `rata ${zlGr(terms.instalment)}`,
    terms.months !== undefined && plural(terms.months, 'rata', 'raty', 'rat'),
    terms.overpayments !== undefined && `nadpłaty: ${terms.overpayments.length}`,
  ].filter(Boolean);
  return `${label}: ${parts.join(', ') || 'inne'}`;
}

function ConflictDialog({ onClose }: { onClose(): void }) {
  const { conflicts, data, resolve } = useStore();
  const [busy, setBusy] = useState(false);
  const conflict = conflicts[0];
  if (!conflict) return null;
  const known = conflict.versions.find((version) => version.data)?.data as { name?: string; assetId?: string; sourceId?: string; goalId?: string; category?: Expense['category'] } | undefined;
  const name =
    known?.name ??
    data.asset.find((asset) => asset.id === known?.assetId)?.name ??
    [...data.expense, ...data.liability].find((item) => item.id === known?.sourceId)?.name ??
    data.goal.find((goal) => goal.id === known?.goalId)?.name ??
    (known?.category && CATEGORY_NAMES[known.category]);
  return (
    <Dialog title="Którą wersję zachować?" onClose={onClose}>
      <p style={{ margin: '14px 0' }}>
        {TYPE_NAMES[conflict.type]}
        {name && `: ${name}`}. Dwa komputery zmieniły to samo, zanim zobaczyły swoje zmiany.
      </p>
      <div className="stack" style={{ gap: 12 }}>
        {conflict.versions.map((version) => (
          <div className="notice" key={version.changeId}>
            <div className="grow">
              <strong>{version.data ? 'Zmienione' : 'Usunięte'}</strong>
              <div className="tiny muted">
                {version.device}, {longDate(version.at.slice(0, 10))}
              </div>
              {version.data && differences(conflict, version.data).map((text) => <div key={text}>{text}</div>)}
            </div>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await resolve(conflict.type, conflict.id, version.changeId);
                setBusy(false);
              }}
            >
              Zachowaj tę
            </button>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

export function Notices({ onSettings }: { onSettings(): void }) {
  const { phase, conflicts, unreadable, error, clearError, leave } = useStore();
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      {phase === 'demo' && (
        <div className="notice">
          <span>Tryb demo. Rodzina i wszystkie kwoty są zmyślone, a zmiany znikną po wyjściu.</span>
          <button type="button" className="button quiet" onClick={() => void leave()}>
            Wyjdź z demo
          </button>
        </div>
      )}
      {error && (
        <div className="notice" role="alert">
          <span>{ERROR_TEXT[error]}</span>
          <button type="button" className="button quiet" onClick={clearError}>
            Rozumiem
          </button>
        </div>
      )}
      {conflicts.length > 0 && (
        <div className="notice">
          <span>Do rozstrzygnięcia: {plural(conflicts.length, 'pozycja', 'pozycje', 'pozycji')} w dwóch wersjach.</span>
          <button type="button" className="button" onClick={() => setChoosing(true)}>
            Porównaj
          </button>
        </div>
      )}
      {unreadable.length > 0 && (
        <div className="notice">
          <span>Nie mogę odczytać: {plural(unreadable.length, 'plik', 'pliki', 'plików')}. Pozostałe dane są wczytane.</span>
          <button type="button" className="button quiet" onClick={onSettings}>
            Pokaż
          </button>
        </div>
      )}
      <MoveNotices />
      {choosing && conflicts.length > 0 && <ConflictDialog key={conflicts[0]!.id} onClose={() => setChoosing(false)} />}
    </>
  );
}
