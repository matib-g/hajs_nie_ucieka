import { useState } from 'react';
import { monthsOf } from '../../core/business';
import type { Child, ZeroTax } from '../../core/model';
import { childCounts, internetAllowed, isLargeFamily, returnUntil, youngUntil } from '../../core/reliefs';
import type { TaxResult } from '../../core/tax';
import type { TaxRules } from '../../core/taxRules';
import { ReliefForm, type Relief } from '../forms/ReliefForm';
import { longDate, plural, zl } from '../format';
import { DEDUCTION_NAMES, ZERO_TAX_NAMES } from '../reliefs';
import { useStore } from '../store';
import { Icon, type IconName } from './icons';

function zeroTaxPeriod(item: ZeroTax): string {
  if (item.kind === 'young') return `do ${longDate(youngUntil(item.birthDate))}`;
  if (item.kind === 'return') return `od ${item.firstYear} do ${returnUntil(item.firstYear)} roku`;
  return `od ${longDate(item.from)}`;
}

/** `gain` is how much more the family keeps in this year thanks to all the reliefs. */
export function ReliefsCard({ tax, rules, gain }: { tax: TaxResult; rules: TaxRules; gain: number }) {
  const { data } = useStore();
  const [editing, setEditing] = useState<Relief | 'new' | null>(null);
  const { year } = rules;
  const personName = (id: string) => data.person.find((person) => person.id === id)?.name ?? 'bez osoby';
  const months = (child: Child) => monthsOf(year).filter((month) => childCounts(child, month)).length;
  const deductions = data.deduction.filter((item) => item.year === year);
  const entered = deductions.reduce((sum, item) => sum + item.amount, 0);
  const deducted = tax.people.reduce((sum, person) => sum + person.reliefDeduction, 0);
  const largeFamily = data.person.filter((person) => isLargeFamily(person.id, data.child, year));
  const lateInternet = deductions.some((item) => item.kind === 'internet' && !internetAllowed(item.personId, data.deduction, rules));
  const empty = data.child.length + data.zeroTax.length + data.deduction.length === 0;

  const line = (relief: Relief, icon: IconName, title: string, note: string, value: string) => (
    <button type="button" className="position" key={relief.entity.id} onClick={() => setEditing(relief)}>
      <span className="tile">
        <Icon name={icon} />
      </span>
      <span className="grow">
        <span className="line-title">{title}</span>
        <span className="line-note">{note}</span>
      </span>
      <span className="nowrap strong">{value}</span>
      <Icon name="right" size={18} className="arrow" />
    </button>
  );

  const notes = [
    tax.child.overLimit && `Na jedno dziecko ulga przysługuje, gdy rodzice mają razem do ${zl(rules.reliefs.oneChildIncomeLimit)} dochodu w roku. Macie więcej, więc jej nie liczę.`,
    tax.child.refund > 0 && `Podatek jest niższy niż ulga na dzieci, więc urząd wypłaci Wam ${zl(tax.child.refund)}.`,
    largeFamily.length > 0 && `Przy czworgu dzieci dochodzi zerowy PIT dla rodzin 4+: ${largeFamily.map((person) => person.name).join(' i ')}, do ${zl(rules.reliefs.zeroTaxLimit)} przychodu na osobę.`,
    lateInternet && 'Internet odlicza się przez dwa kolejne lata, a od 2027 roku nie można już zacząć. Tej kwoty nie liczę.',
    deducted < entered && `Z wpisanych wydatków odliczam ${zl(deducted)} z ${zl(entered)}. Resztę zatrzymują limity, za niski dochód albo podatek liniowy.`,
  ].filter((note) => note !== false);

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="serif">Ulgi</h2>
        <button type="button" className="button" onClick={() => setEditing('new')}>
          Dodaj ulgę
        </button>
      </div>
      {empty && <p className="empty">Dzieci, zerowy PIT dla młodych, na powrót i dla seniorów, termomodernizacja, darowizny, rehabilitacja i internet.</p>}
      {[...data.child]
        .sort((a, b) => a.birthDate.localeCompare(b.birthDate))
        .map((child) => {
          const count = months(child);
          return line(
            { type: 'child', entity: child },
            'child',
            child.name,
            `Ulga na dziecko, ur. ${longDate(child.birthDate)}, ${child.parentIds.map(personName).join(' i ')}`,
            count === 0 ? `nie w ${year}` : count === 12 ? 'cały rok' : plural(count, 'miesiąc', 'miesiące', 'miesięcy'),
          );
        })}
      {data.zeroTax.map((item) => line({ type: 'zeroTax', entity: item }, 'shield', ZERO_TAX_NAMES[item.kind], `${personName(item.personId)}, ${zeroTaxPeriod(item)}`, ''))}
      {deductions.map((item) => line({ type: 'deduction', entity: item }, 'receipt', DEDUCTION_NAMES[item.kind], `${personName(item.personId)}, ${item.year}`, zl(item.amount)))}
      {!empty && (
        <p style={{ marginTop: 14 }} data-testid="relief-gain">
          {gain > 0 ? `Dzięki ulgom zostaje Wam ${zl(gain)} więcej w ${year} roku. ` : `W ${year} roku te ulgi nic nie zmieniają. `}
          {notes.join(' ')}
        </p>
      )}
      {editing && <ReliefForm {...(editing !== 'new' && { relief: editing })} year={year} onClose={() => setEditing(null)} />}
    </section>
  );
}
