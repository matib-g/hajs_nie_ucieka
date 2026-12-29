import { useState } from 'react';
import { parseDecimal } from '../../core/money';
import { ACCOUNT_TYPES, CURRENCIES, FOREIGN_CURRENCIES, fromKind, kindOf, TYPES_OF, type Asset, type AssetEvent, type AssetKind, type Listing, type Mutation } from '../../core/model';
import { isAccount, isPriced } from '../../core/portfolio';
import { SelectField, TextField } from '../components/ui';
import { BANKS, CURRENCY_NAMES, KIND_NAMES } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { ListingPicker } from './ListingPicker';
import { useForm } from './useForm';

/** Everything that can be added, in the order in which families usually think of it. */
const KINDS: AssetKind[] = [
  ...TYPES_OF.account, 'foreign', ...TYPES_OF.fund, 'bond', 'property', 'car', 'gold', ...TYPES_OF.metal, 'other',
];
const UNIT_LABELS: Partial<Record<AssetKind, string>> = {
  bond: 'Liczba obligacji',
  gold: 'Gramy czystego złota',
  silver: 'Gramy czystego srebra',
  platinum: 'Gramy czystej platyny',
  palladium: 'Gramy czystego palladu',
};
const ONLY_THIS = 'Tylko pieniądze z tej jednej pozycji. Inne konta i lokaty dodajcie osobno.';

/** Kinds an asset can still change to. Another class would need other numbers. */
function kindsFor(asset: Asset): AssetKind[] {
  const types: readonly AssetKind[] = TYPES_OF[asset.class as keyof typeof TYPES_OF] ?? [];
  return asset.type === null && types.length > 0 ? [asset.class, ...types] : [...types];
}

/** `start` adds an asset of one of the given kinds. */
export function AssetForm({ asset, start, onClose, onRemoved }: { asset?: Asset; start?: { kinds: AssetKind[]; title: string }; onClose(): void; onRemoved?(): void }) {
  const { data, today, market, phase, refreshQuotes } = useStore();
  const kinds = asset ? kindsFor(asset) : (start?.kinds ?? KINDS);
  const form = useForm({
    name: asset?.name ?? '',
    kind: asset ? kindOf(asset) : kinds[0]!,
    bank: asset?.bank ?? '',
    account: asset?.account ?? ('regular' as Asset['account']),
    person: asset?.personId ?? '',
    currency: asset?.currency ?? ('PLN' as Asset['currency']),
    accountCurrency: asset?.class === 'foreign' ? asset.currency : ('EUR' as Asset['currency']),
    okiKind: asset?.okiKind ?? ('investment' as Asset['okiKind']),
    bondRates: asset?.bondRates.map((rate) => String(rate).replace('.', ',')).join('; ') ?? '',
    date: today,
    amount: '',
    units: '',
  });
  const [listing, setListing] = useState(asset?.listing ?? null);
  const { kind } = form.values;
  const { class: name, type } = fromKind(kind);
  const unitBased = isPriced({ class: name }) || name === 'bond';
  const isBalance = isAccount({ class: name });
  const canUseAccount = name === 'fund' || name === 'bond' || name === 'account';
  const currency = name === 'foreign' ? form.values.accountCurrency : name === 'fund' ? form.values.currency : 'PLN';
  const banks = [...new Set([...data.asset.flatMap((item) => item.bank ?? []), ...BANKS])].sort((a, b) => a.localeCompare(b, 'pl'));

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
      if (name === 'bond' && rates.some((rate) => rate === null || rate < 0 || rate > 100)) {
        read.fail('bondRates', 'Wpisz oprocentowanie kolejnych lat, na przykład 6; 5,2.');
      }
      const bank = isBalance ? form.values.bank.trim() : '';
      if (bank.length > 60) read.fail('bank', 'Nazwa banku może mieć najwyżej 60 znaków.');
      const entity: Asset = {
        id,
        name: read.text('name'),
        class: name,
        type,
        bank: bank || null,
        account,
        personId: form.values.person || null,
        currency,
        okiKind: form.values.okiKind,
        bondRates: name === 'bond' ? (rates as number[]) : [],
        listing: name === 'fund' ? listing : null,
      };
      const mutations: Mutation[] = [{ type: 'asset', id, data: entity }];
      if (!asset) {
        const event: AssetEvent = {
          id: newId(),
          assetId: id,
          date: read.date('date'),
          kind: unitBased ? 'buy' : 'value',
          amount: read.money('amount'),
          units: unitBased ? read.units('units') : 0,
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
        const connected = name === 'fund' && listing && listing.symbol !== asset?.listing?.symbol;
        const foreign = currency !== (asset?.currency ?? 'PLN');
        const metal = name === 'gold' || name === 'metal';
        if (connected || foreign || (metal && kind !== (asset && kindOf(asset)))) void refreshQuotes();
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
        {kinds.length > 1 && (
          <SelectField
            label="Rodzaj"
            {...form.bind('kind')}
            {...(kind === 'etf' && { hint: 'Inne fundusze inwestycyjne też tu pasują.' })}
            options={kinds.map((value) => ({ value, label: asset && value === asset.class ? 'Jeszcze nie wybrany' : KIND_NAMES[value] }))}
          />
        )}
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
      </div>
      <div className="fields">
        {isBalance && <TextField label="Bank" hint="Można zostawić puste." suggestions={banks} {...form.bind('bank')} />}
        {name === 'foreign' && (
          <SelectField
            label="Waluta"
            {...form.bind('accountCurrency')}
            {...(asset && { hint: 'Zmiana waluty nie przelicza wpisanych kwot.' })}
            options={FOREIGN_CURRENCIES.map((value) => ({ value, label: `${value}, ${CURRENCY_NAMES[value]}` }))}
          />
        )}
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
        {name === 'fund' && (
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
        {name === 'bond' && (
          <TextField label="Oprocentowanie w kolejnych latach" className="full" hint="Procenty oddzielone średnikami. Ostatni obowiązuje do końca." {...form.bind('bondRates')} />
        )}
      </div>
      {name === 'fund' && <ListingPicker value={listing} onChange={pickListing} />}
      {name === 'metal' && (
        <p className="small muted">
          {phase !== 'demo' && market.source !== 'none'
            ? 'Cena pobiera się sama raz dziennie, a kurs dolara z NBP.'
            : 'NBP podaje tylko cenę złota. Cenę tego kruszcu wpisujecie ręcznie. Może też pobierać się sama z Yahoo albo EODHD, co włączycie w Ustawieniach.'}
        </p>
      )}
      {!asset && (
        <div className="fields">
          <TextField label={unitBased ? 'Data zakupu' : isBalance ? 'Stan na dzień' : 'Wartość na dzień'} type="date" {...form.bind('date')} />
          {unitBased && <TextField label={UNIT_LABELS[kind] ?? 'Liczba sztuk'} type="money" {...form.bind('units')} />}
          <TextField
            label={unitBased ? 'Zapłacona kwota w PLN' : kind === 'deposit' ? 'Kwota lokaty w PLN' : `${isBalance ? 'Saldo' : 'Wartość'} w ${currency}`}
            type="money"
            {...(isBalance && { hint: ONLY_THIS })}
            {...form.bind('amount')}
          />
        </div>
      )}
    </FormDialog>
  );
}
