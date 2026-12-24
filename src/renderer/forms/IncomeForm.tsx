import { activeIn } from '../../core/business';
import { monthOf, yearOf } from '../../core/dates';
import type { Business, Income } from '../../core/model';
import { TAX_YEARS, taxRules } from '../../core/taxRules';
import { SelectField, TextField } from '../components/ui';
import { INCOME_NAMES, toInput, zl, zlGr } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

type Terms = Business['business'];

const TAX_OPTIONS: { value: Terms['tax']['form']; label: string }[] = [
  { value: 'scale', label: 'Skala podatkowa, 12% i 32%' },
  { value: 'linear', label: 'Podatek liniowy, 19%' },
  { value: 'lump', label: 'Ryczałt od przychodu' },
];

const LUMP_OPTIONS = [
  { value: '17', label: '17%, wolne zawody' },
  { value: '15', label: '15%, np. doradztwo w zarządzaniu' },
  { value: '14', label: '14%, np. architekci i inżynierowie' },
  { value: '12', label: '12%, np. programowanie' },
  { value: '10', label: '10%, sprzedaż nieruchomości' },
  { value: '8.5', label: '8,5%, wiele innych usług' },
  { value: '5.5', label: '5,5%, produkcja i budowa' },
  { value: '3', label: '3%, handel i gastronomia' },
  { value: '2', label: '2%, własne produkty rolne' },
];

const SOCIAL_OPTIONS: { value: Terms['social']['kind']; label: string }[] = [
  { value: 'full', label: 'Pełne' },
  { value: 'reduced', label: 'Preferencyjne, pierwsze 24 miesiące' },
  { value: 'custom', label: 'Mały ZUS Plus' },
  { value: 'none', label: 'Tylko zdrowotna: etat albo ulga na start' },
];

export function IncomeForm({ income, onClose }: { income?: Income; onClose(): void }) {
  const { data, today } = useStore();
  const terms = income?.kind === 'business' ? income.business : null;
  const form = useForm({
    name: income?.name ?? '',
    kind: income?.kind ?? ('employment' as Income['kind']),
    person: income?.personId ?? data.person[0]!.id,
    monthly: income ? toInput(income.monthly) : '',
    from: income?.from ?? `${today.slice(0, 4)}-01-01`,
    to: income?.to ?? '',
    costs: terms ? toInput(terms.costs) : '0',
    tax: terms?.tax.form ?? ('scale' as Terms['tax']['form']),
    rate: terms?.tax.form === 'lump' ? String(terms.tax.rate) : '12',
    social: terms?.social.kind ?? ('full' as Terms['social']['kind']),
    base: terms?.social.kind === 'custom' ? toInput(terms.social.base) : '',
    sickness: (terms?.sickness ?? true) ? 'yes' : 'no',
  });
  const { kind, tax, social, person } = form.values;
  const isBusiness = kind === 'business';
  const law = (taxRules(yearOf(today)) ?? taxRules(TAX_YEARS.at(-1)!)!).business;
  const salary = data.income
    .filter((item) => item.kind === 'employment' && item.personId === person && activeIn(item, monthOf(today)))
    .reduce((total, item) => total + item.monthly, 0);

  return (
    <FormDialog
      title={income ? 'Edytuj dochód' : 'Dodaj dochód'}
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const id = income?.id ?? newId();
          const to = form.values.to ? read.date('to') : null;
          const common = {
            id,
            name: read.text('name'),
            personId: person,
            monthly: read.money('monthly', { zero: true }),
            from: read.date('from'),
            to,
          };
          if (to && to < common.from) read.fail('to', 'Koniec musi być po początku.');
          const entity: Income =
            kind === 'business'
              ? {
                  ...common,
                  kind,
                  business: {
                    costs: read.money('costs', { zero: true }),
                    tax: tax === 'lump' ? { form: tax, rate: Number(form.values.rate) } : { form: tax },
                    social: social === 'custom' ? { kind: social, base: read.money('base') } : { kind: social },
                    sickness: form.values.sickness === 'yes',
                  },
                }
              : { ...common, kind };
          return [{ type: 'income' as const, id, data: entity }];
        })
      }
      remove={income && { label: 'Usuń dochód', confirm: 'Na pewno usunąć?', mutations: () => [{ type: 'income', id: income.id, data: null }] }}
    >
      <div className="fields">
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
        <SelectField label="Osoba" {...form.bind('person')} options={data.person.map((item) => ({ value: item.id, label: item.name }))} />
      </div>
      <div className="fields">
        <SelectField
          label="Rodzaj"
          className="wide"
          {...form.bind('kind')}
          options={(Object.keys(INCOME_NAMES) as Income['kind'][]).map((value) => ({ value, label: INCOME_NAMES[value] }))}
        />
        <TextField label={isBusiness ? 'Przychód miesięcznie' : 'Kwota miesięcznie'} type="money" {...(isBusiness && { hint: 'Bez VAT.' })} {...form.bind('monthly')} />
      </div>
      {isBusiness && (
        <>
          <div className="fields">
            <SelectField
              label="Forma opodatkowania"
              className="wide"
              {...(tax !== 'scale' && { hint: 'Wyklucza wspólne rozliczenie małżonków.' })}
              {...form.bind('tax')}
              options={TAX_OPTIONS}
            />
            <TextField
              label="Koszty miesięcznie"
              type="money"
              hint={tax === 'lump' ? 'Nie obniżają ryczałtu, tylko kwotę na rękę. Nie powtarzaj ich w wydatkach.' : 'Bez VAT i składek ZUS. Nie powtarzaj ich w wydatkach.'}
              {...form.bind('costs')}
            />
          </div>
          {tax === 'lump' && (
            <div className="fields">
              <SelectField
                label="Stawka ryczałtu"
                hint="Zależy od rodzaju usługi (PKWiU). Przy kilku stawkach dodaj osobny dochód dla każdej."
                {...form.bind('rate')}
                options={LUMP_OPTIONS}
              />
            </div>
          )}
          <div className="fields">
            <SelectField
              label="Składki ZUS"
              className="wide"
              {...(social !== 'none' && salary >= law.minimumWage && { hint: `Przy etacie z pensją od ${zl(law.minimumWage)} wystarczy sama zdrowotna.` })}
              {...form.bind('social')}
              options={SOCIAL_OPTIONS}
            />
            {social !== 'none' && (
              <SelectField
                label="Chorobowa"
                {...form.bind('sickness')}
                options={[
                  { value: 'yes', label: 'Tak, dobrowolnie' },
                  { value: 'no', label: 'Nie' },
                ]}
              />
            )}
          </div>
          {social === 'custom' && (
            <div className="fields">
              <TextField
                label="Podstawa składek"
                type="money"
                hint={`Wyliczona dla ZUS: od ${zlGr(law.reducedBase)} do ${zlGr(law.fullBase)}.`}
                {...form.bind('base')}
              />
            </div>
          )}
        </>
      )}
      <div className="fields">
        <TextField label="Od kiedy" type="date" {...form.bind('from')} />
        <TextField label="Do kiedy" type="date" hint="Zostaw puste, jeśli trwa." {...form.bind('to')} />
      </div>
    </FormDialog>
  );
}
