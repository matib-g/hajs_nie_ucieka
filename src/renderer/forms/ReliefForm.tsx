import { yearOf } from '../../core/dates';
import type { Child, Deduction, Mutation, ZeroTax } from '../../core/model';
import { returnUntil, youngUntil } from '../../core/reliefs';
import { TAX_YEARS, taxRules } from '../../core/taxRules';
import { SelectField, TextField } from '../components/ui';
import { longDate, toInput, zl } from '../format';
import { DEDUCTION_NAMES, ZERO_TAX_NAMES } from '../reliefs';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

export type Relief =
  | { type: 'child'; entity: Child }
  | { type: 'zeroTax'; entity: ZeroTax }
  | { type: 'deduction'; entity: Deduction };

type Kind = 'child' | ZeroTax['kind'] | Deduction['kind'];

const KIND_NAMES: Record<Kind, string> = { child: 'Ulga na dziecko', ...ZERO_TAX_NAMES, ...DEDUCTION_NAMES };

/** The relief for moving back covers only people who moved after 2021. */
const FIRST_RETURN = 2022;

const YES_NO = [
  { value: 'no', label: 'Nie' },
  { value: 'yes', label: 'Tak' },
];

export function ReliefForm({ relief, year, onClose }: { relief?: Relief; year: number; onClose(): void }) {
  const { data, today } = useStore();
  const child = relief?.type === 'child' ? relief.entity : null;
  const zeroTax = relief?.type === 'zeroTax' ? relief.entity : null;
  const deduction = relief?.type === 'deduction' ? relief.entity : null;
  const people = data.person;
  const parents = [
    ...people.flatMap((a, index) => people.slice(index + 1).map((b) => ({ ids: [a.id, b.id], label: `${a.name} i ${b.name}` }))),
    ...people.map((person) => ({ ids: [person.id], label: people.length > 1 ? `Tylko ${person.name}` : person.name })),
  ].map(({ ids, label }) => ({ value: JSON.stringify(ids), label }));
  const savedParents = parents.find((option) => (JSON.parse(option.value) as string[]).every((id) => child?.parentIds.includes(id)));

  const form = useForm({
    kind: (child ? 'child' : (zeroTax ?? deduction)?.kind ?? 'child') as Kind,
    name: child?.name ?? '',
    birthDate: child?.birthDate ?? (zeroTax?.kind === 'young' ? zeroTax.birthDate : ''),
    parents: (savedParents ?? parents[0]!).value,
    studyUntil: child?.studyUntil ?? '',
    disabled: child?.disabled ? 'yes' : 'no',
    person: (zeroTax ?? deduction)?.personId ?? people[0]!.id,
    firstYear: String(zeroTax?.kind === 'return' ? zeroTax.firstYear : year),
    from: zeroTax?.kind === 'senior' ? zeroTax.from : '',
    year: String(deduction?.year ?? year),
    amount: deduction ? toInput(deduction.amount) : '',
  });
  const { kind, birthDate, firstYear } = form.values;
  const law = taxRules(Number(form.values.year))?.reliefs ?? taxRules(TAX_YEARS[0]!)!.reliefs;
  const years = [...new Set([TAX_YEARS[0]! - 1, ...TAX_YEARS, Number(form.values.year)])].sort();
  const returnYears = Array.from({ length: Math.max(TAX_YEARS.at(-1)!, yearOf(today)) - FIRST_RETURN + 1 }, (_, index) => FIRST_RETURN + index);
  const isDeduction = kind in DEDUCTION_NAMES;
  const amountHint: Record<Deduction['kind'], string> = {
    renovation: `Z faktur, do ${zl(law.renovationLimit)} na osobę łącznie przez wszystkie lata.`,
    donation: `Do ${law.donationPercent}% dochodu. Litr oddanej krwi to ${zl(law.bloodPerLitre)}.`,
    rehabilitation: 'Suma wydatków, które można odliczyć.',
    internet: `Do ${zl(law.internetLimit)} rocznie.`,
  };

  const build = () =>
    form.read((read): Mutation[] => {
      const id = relief?.entity.id ?? newId();
      const personId = form.values.person;
      if (kind === 'child') {
        const born = read.date('birthDate');
        const studyUntil = form.values.studyUntil ? read.date('studyUntil') : null;
        if (studyUntil && studyUntil < born) read.fail('studyUntil', 'Koniec nauki musi być po dacie urodzenia.');
        const entity: Child = {
          id,
          name: read.text('name'),
          birthDate: born,
          parentIds: JSON.parse(form.values.parents) as string[],
          studyUntil,
          disabled: form.values.disabled === 'yes',
        };
        return [{ type: 'child', id, data: entity }];
      }
      if (kind === 'young') return [{ type: 'zeroTax', id, data: { id, personId, kind, birthDate: read.date('birthDate') } }];
      if (kind === 'return') return [{ type: 'zeroTax', id, data: { id, personId, kind, firstYear: Number(firstYear) } }];
      if (kind === 'senior') return [{ type: 'zeroTax', id, data: { id, personId, kind, from: read.date('from') } }];
      return [{ type: 'deduction', id, data: { id, personId, kind, year: Number(form.values.year), amount: read.money('amount') } }];
    });

  const kinds = relief
    ? relief.type === 'child' ? ['child'] : Object.keys(relief.type === 'zeroTax' ? ZERO_TAX_NAMES : DEDUCTION_NAMES)
    : Object.keys(KIND_NAMES);
  const personField = (
    <SelectField label="Osoba" {...form.bind('person')} options={people.map((item) => ({ value: item.id, label: item.name }))} />
  );

  return (
    <FormDialog
      title={relief ? 'Edytuj ulgę' : 'Dodaj ulgę'}
      onClose={onClose}
      build={build}
      remove={relief && { label: 'Usuń ulgę', confirm: 'Na pewno usunąć?', mutations: () => [{ type: relief.type, id: relief.entity.id, data: null }] }}
    >
      <div className="fields">
        <SelectField label="Ulga" className="wide" {...form.bind('kind')} options={(kinds as Kind[]).map((value) => ({ value, label: KIND_NAMES[value] }))} />
        {kind !== 'child' && personField}
      </div>
      {kind === 'child' && (
        <>
          <div className="fields">
            <TextField label="Imię dziecka" className="wide" autoFocus {...form.bind('name')} />
            <TextField label="Data urodzenia" type="date" {...form.bind('birthDate')} />
          </div>
          <div className="fields">
            <SelectField
              label="Kto odlicza"
              hint={people.length > 1 ? 'Małżeństwo odlicza razem. Jedna osoba to samotny rodzic.' : 'Zakładam samotnego rodzica. Drugiego dodasz w Ustawieniach.'}
              {...form.bind('parents')}
              options={parents}
            />
            <TextField label="Uczy się do" type="date" hint="Tylko po 18. urodzinach. Ulga trwa najdłużej do 25 lat." {...form.bind('studyUntil')} />
          </div>
          <div className="fields">
            <SelectField label="Orzeczenie o niepełnosprawności" hint="Znosi limit dochodu rodziców i wieku dziecka." {...form.bind('disabled')} options={YES_NO} />
          </div>
        </>
      )}
      {kind === 'young' && (
        <div className="fields">
          <TextField
            label="Data urodzenia"
            type="date"
            hint={birthDate ? `Pensja bez podatku do ${longDate(youngUntil(birthDate))}.` : 'Pensja bez podatku do 26. urodzin.'}
            {...form.bind('birthDate')}
          />
        </div>
      )}
      {kind === 'return' && (
        <div className="fields">
          <SelectField
            label="Pierwszy rok ulgi"
            hint={`Trwa cztery lata, do końca ${returnUntil(Number(firstYear))} roku. Zacznij od roku przeprowadzki albo następnego.`}
            {...form.bind('firstYear')}
            options={returnYears.map((item) => ({ value: String(item), label: String(item) }))}
          />
        </div>
      )}
      {kind === 'senior' && (
        <div className="fields">
          <TextField label="Od kiedy" type="date" hint="Od 60. urodzin kobiety lub 65. mężczyzny, dopóki nie pobiera emerytury." {...form.bind('from')} />
        </div>
      )}
      {isDeduction && (
        <div className="fields">
          <SelectField
            label="Rok"
            {...(kind === 'internet' && { hint: 'Tylko dwa kolejne lata. Pierwszy raz najpóźniej za 2026.' })}
            {...form.bind('year')}
            options={years.map((item) => ({ value: String(item), label: String(item) }))}
          />
          <TextField label="Kwota w roku" type="money" className="wide" hint={amountHint[kind as Deduction['kind']]} {...form.bind('amount')} />
        </div>
      )}
      {(kind === 'return' || kind === 'senior' || kind === 'young') && (
        <p className="small muted">
          Do {zl(law.zeroTaxLimit)} przychodu rocznie, razem ze wszystkich zerowych PIT-ów. {kind === 'young' ? 'Obejmuje umowę o pracę.' : 'Obejmuje umowę o pracę i działalność.'}
        </p>
      )}
    </FormDialog>
  );
}
