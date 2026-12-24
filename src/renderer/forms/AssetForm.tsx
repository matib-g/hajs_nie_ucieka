import { useState } from 'react';
import { parseDecimal } from '../../core/money';
import { ACCOUNT_TYPES, ASSET_CLASSES, CURRENCIES, type Asset, type AssetEvent, type Listing, type Mutation } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { CLASS_NAMES } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { ListingPicker } from './ListingPicker';
import { useForm } from './useForm';

const isUnitBased = (name: Asset['class']) => name === 'fund' || name === 'gold' || name === 'bond';
const UNIT_LABEL = { fund: 'Liczba sztuk', gold: 'Gramy czystego złota', bond: 'Liczba obligacji' } as const;

/** `start` adds an asset of a kind that was already chosen. */
export function AssetForm({ asset, start, onClose, onRemoved }: { asset?: Asset; start?: { class: Asset['class']; title: string }; onClose(): void; onRemoved?(): void }) {
  const { data, today, refreshQuotes } = useStore();
  const form = useForm({
    name: asset?.name ?? '',
    class: asset?.class ?? start?.class ?? ('account' as Asset['class']),
    account: asset?.account ?? ('regular' as Asset['account']),
    person: asset?.personId ?? '',
    currency: asset?.currency ?? ('PLN' as Asset['currency']),
    okiKind: asset?.okiKind ?? ('investment' as Asset['okiKind']),
    bondRates: asset?.bondRates.map((rate) => String(rate).replace('.', ',')).join('; ') ?? '',
    date: today,
    amount: '',
    units: '',
  });
  const [listing, setListing] = useState(asset?.listing ?? null);
  const kind = form.values.class;
  const canUseAccount = kind === 'fund' || kind === 'bond' || kind === 'account';

  const pickListing = (picked: Listing | null, name = '') => {
    setListing(picked);
    if (!form.values.name.trim()) form.set('name', name.slice(0, 120));
    // Typed prices keep their own currency, so it only changes while there are none.
    const typed = data.assetEvent.some((event) => event.assetId === asset?.id && event.kind === 'price');
    if (picked && !typed) form.set('currency', picked.currency === 'GBX' ? 'GBP' : picked.currency);
  };

  const build = () =>
    form.read((read): Mutation[] => {
      const id = asset?.id ?? newId();
      const account = canUseAccount ? form.values.account : 'regular';
      if (account !== 'regular' && !form.values.person) read.fail('person', `Konto ${account} musi mieć właściciela.`);
      const rates = form.values.bondRates.split(';').map((text) => parseDecimal(text.replace('%', '')));
      if (kind === 'bond' && rates.some((rate) => rate === null || rate < 0 || rate > 100)) {
        read.fail('bondRates', 'Wpisz oprocentowanie kolejnych lat, na przykład 6; 5,2.');
      }
      const entity: Asset = {
        id,
        name: read.text('name'),
        class: kind,
        account,
        personId: form.values.person || null,
        currency: kind === 'fund' ? form.values.currency : 'PLN',
        okiKind: form.values.okiKind,
        bondRates: kind === 'bond' ? (rates as number[]) : [],
        listing: kind === 'fund' ? listing : null,
      };
      const mutations: Mutation[] = [{ type: 'asset', id, data: entity }];
      if (!asset) {
        const event: AssetEvent = {
          id: newId(),
          assetId: id,
          date: read.date('date'),
          kind: isUnitBased(kind) ? 'buy' : 'value',
          amount: read.money('amount'),
          units: isUnitBased(kind) ? read.units('units') : 0,
        };
        mutations.push({ type: 'assetEvent', id: event.id, data: event });
      }
      return mutations;
    });

  return (
    <FormDialog
      title={asset ? 'Edytuj aktywo' : (start?.title ?? 'Dodaj aktywo')}
      build={build}
      onSaved={() => {
        // Gold, a foreign currency or a new connection would otherwise wait for its first price until the next day.
        const connected = kind === 'fund' && listing && listing.symbol !== asset?.listing?.symbol;
        const foreign = kind === 'fund' && form.values.currency !== (asset?.currency ?? 'PLN');
        if (connected || foreign || (kind === 'gold' && !asset)) void refreshQuotes();
      }}
      onClose={onClose}
      {...(onRemoved && { onRemoved })}
      remove={
        asset && {
          label: 'Usuń',
          confirm: 'Na pewno usunąć razem z historią?',
          mutations: () => [
            { type: 'asset', id: asset.id, data: null },
            ...data.assetEvent
              .filter((event) => event.assetId === asset.id)
              .map((event): Mutation => ({ type: 'assetEvent', id: event.id, data: null })),
          ],
        }
      }
    >
      <div className="fields">
        {!asset && !start && (
          <SelectField label="Rodzaj" {...form.bind('class')} options={ASSET_CLASSES.map((value) => ({ value, label: CLASS_NAMES[value] }))} />
        )}
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
      </div>
      <div className="fields">
        {canUseAccount && (
          <SelectField
            label="Konto"
            {...form.bind('account')}
            options={ACCOUNT_TYPES.map((value) => ({ value, label: value === 'regular' ? 'Zwykłe' : value }))}
          />
        )}
        <SelectField
          label="Właściciel"
          {...form.bind('person')}
          {...(data.person.length === 0 && { hint: 'Osoby dodasz w Ustawieniach.' })}
          options={[{ value: '', label: 'Wspólne' }, ...data.person.map((person) => ({ value: person.id, label: person.name }))]}
        />
        {kind === 'fund' && (
          <SelectField label="Waluta ręcznej ceny" {...form.bind('currency')} options={CURRENCIES.map((value) => ({ value, label: value }))} />
        )}
        {canUseAccount && form.values.account === 'OKI' && (
          <SelectField
            label="Rodzaj na OKI"
            {...form.bind('okiKind')}
            options={[
              { value: 'investment', label: 'Inwestycje objęte zwolnieniem' },
              { value: 'savings', label: 'Oszczędności' },
              { value: 'other', label: 'Bez zwolnienia' },
            ]}
          />
        )}
        {kind === 'bond' && (
          <TextField label="Oprocentowanie w kolejnych latach" className="full" hint="Procenty oddzielone średnikami. Ostatni obowiązuje do końca." {...form.bind('bondRates')} />
        )}
      </div>
      {kind === 'fund' && <ListingPicker value={listing} onChange={pickListing} />}
      {!asset && (
        <div className="fields">
          <TextField label={isUnitBased(kind) ? 'Data zakupu' : 'Wartość na dzień'} type="date" {...form.bind('date')} />
          {isUnitBased(kind) && <TextField label={UNIT_LABEL[kind as 'fund']} type="money" {...form.bind('units')} />}
          <TextField label={isUnitBased(kind) ? 'Zapłacona kwota w PLN' : 'Wartość w PLN'} type="money" {...form.bind('amount')} />
        </div>
      )}
    </FormDialog>
  );
}
