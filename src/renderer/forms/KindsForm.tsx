import { TYPES_OF, type Asset, type AssetKind, type Mutation } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { BANKS, KIND_NAMES } from '../format';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

/** Only a suggestion, visible in the form before it is saved. */
function guess({ class: name, name: text }: Asset): AssetKind | '' {
  if (name === 'account') return /lokat/i.test(text) ? 'deposit' : /oszcz/i.test(text) ? 'savings' : '';
  if (name === 'fund') return /etf|ucits|fundusz/i.test(text) ? 'etf' : '';
  return '';
}

/** Says at once what assets from older versions are. Whatever is left empty stays as it was. */
export function KindsForm({ assets, onClose }: { assets: Asset[]; onClose(): void }) {
  const form = useForm<Record<string, string>>(
    Object.fromEntries(assets.flatMap((asset) => [[`kind ${asset.id}`, guess(asset)], [`bank ${asset.id}`, asset.bank ?? '']])),
  );
  const field = (key: string) => {
    const { value, ...rest } = form.bind(key);
    return { ...rest, value: value ?? '' };
  };
  return (
    <FormDialog
      title="Co to za pozycje?"
      onClose={onClose}
      build={() =>
        form.read((read) =>
          assets.flatMap((asset): Mutation[] => {
            const type = form.values[`kind ${asset.id}`] as Asset['type'] | '';
            const bank = form.values[`bank ${asset.id}`]!.trim();
            if (bank.length > 60) read.fail(`bank ${asset.id}`, 'Nazwa banku może mieć najwyżej 60 znaków.');
            if (!type && !bank) return [];
            return [{ type: 'asset', id: asset.id, data: { ...asset, type: type || null, bank: bank || null } }];
          }),
        )
      }
    >
      <p className="small muted">Kwoty i historia się nie zmienią. Czego nie wiecie, możecie zostawić na później.</p>
      {assets.map((asset) => (
        <div key={asset.id} role="group" aria-label={asset.name} className="fields">
          <SelectField
            label={asset.name}
            className="wide"
            {...field(`kind ${asset.id}`)}
            options={[{ value: '', label: 'Wybierz rodzaj' }, ...TYPES_OF[asset.class as keyof typeof TYPES_OF].map((value) => ({ value, label: KIND_NAMES[value] }))]}
          />
          {asset.class === 'account' && <TextField label="Bank" suggestions={BANKS} {...field(`bank ${asset.id}`)} />}
        </div>
      ))}
    </FormDialog>
  );
}
