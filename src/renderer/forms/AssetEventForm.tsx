import type { Asset, AssetEvent } from '../../core/model';
import { isAccount, isPriced } from '../../core/portfolio';
import { SelectField, TextField } from '../components/ui';
import { toInput } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

type Kind = AssetEvent['kind'];

/** Names of the transactions that make sense for a given kind of asset. */
export function eventNames(asset: Asset): Partial<Record<Kind, string>> {
  switch (asset.class) {
    case 'fund':
    case 'gold':
    case 'metal':
      return { buy: 'Zakup', sell: 'Sprzedaż', price: 'Nowa cena' };
    case 'bond':
      return { buy: 'Zakup', sell: 'Wykup' };
    case 'account':
    case 'foreign':
      return { value: 'Nowe saldo', buy: 'Wpłata', sell: 'Wypłata' };
    default:
      return { value: 'Ręczna wycena', buy: 'Zakup', sell: 'Sprzedaż' };
  }
}

export function AssetEventForm({ asset, event, onClose }: { asset: Asset; event?: AssetEvent; onClose(): void }) {
  const { today } = useStore();
  const names = eventNames(asset);
  const kinds = Object.keys(names) as Kind[];
  const form = useForm({
    kind: event?.kind ?? (asset.class === 'fund' || asset.class === 'metal' ? 'price' : kinds[0]!),
    date: event?.date ?? today,
    amount: event ? toInput(event.amount) : '',
    units: event?.units ? String(event.units).replace('.', ',') : '',
  });
  const { kind } = form.values;
  const unitBased = (isPriced(asset) || asset.class === 'bond') && kind !== 'price';
  const byWeight = isPriced(asset) && asset.class !== 'fund';
  const currency = asset.class === 'foreign' ? asset.currency : 'PLN';
  const amountLabel =
    kind === 'price'
      ? `Cena za ${byWeight ? 'gram' : 'sztukę'} w ${asset.currency}`
      : kind === 'value'
        ? `${isAccount(asset) ? 'Saldo' : 'Wartość'} w ${currency}`
        : kind === 'buy'
          ? `${isAccount(asset) ? 'Wpłacona' : 'Zapłacona'} kwota w ${currency}`
          : `${isAccount(asset) ? 'Wypłacona' : 'Otrzymana'} kwota w ${currency}`;

  return (
    <FormDialog
      title={event ? 'Edytuj wpis' : `${asset.name}: nowy wpis`}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = event?.id ?? newId();
          const date = read.date('date');
          if (date > today) read.fail('date', 'Data nie może być z przyszłości.');
          const data: AssetEvent = {
            id,
            assetId: asset.id,
            kind,
            date,
            amount: read.money('amount', { zero: kind === 'value' }),
            units: unitBased ? read.units('units') : 0,
          };
          return [{ type: 'assetEvent' as const, id, data }];
        })
      }
      remove={
        event && {
          label: 'Usuń wpis',
          confirm: 'Na pewno usunąć?',
          mutations: () => [{ type: 'assetEvent', id: event.id, data: null }],
        }
      }
    >
      <div className="fields">
        <SelectField label="Co się stało" {...form.bind('kind')} options={kinds.map((value) => ({ value, label: names[value]! }))} />
        <TextField label="Data" type="date" {...form.bind('date')} />
      </div>
      <div className="fields">
        {unitBased && <TextField label={byWeight ? 'Gramy' : 'Liczba sztuk'} type="money" {...form.bind('units')} />}
        <TextField label={amountLabel} type="money" {...form.bind('amount')} />
      </div>
    </FormDialog>
  );
}
