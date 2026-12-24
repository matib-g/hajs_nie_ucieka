import type { IsoMonth } from '../../core/dates';
import { changeLimits, limitIn, suggestedLimit, typicalSpending, type LimitCategory } from '../../core/limits';
import { LIMIT_CATEGORIES } from '../../core/model';
import { TextField } from '../components/ui';
import { CATEGORY_NAMES, monthYearGenitive, toInput, zl } from '../format';
import { useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

const forEachCategory = <T,>(value: (category: LimitCategory) => T) =>
  Object.fromEntries(LIMIT_CATEGORIES.map((category) => [category, value(category)])) as Record<LimitCategory, T>;

export function LimitsForm({ month, onClose }: { month: IsoMonth; onClose(): void }) {
  const { data, today } = useStore();
  const typical = typicalSpending(data, today);
  const form = useForm(
    forEachCategory((category) => {
      const amount = limitIn(data.limit, category, month);
      return amount === null ? '' : toInput(amount);
    }),
  );
  const isEmpty = (category: LimitCategory) => form.values[category].trim() === '';
  const missing = LIMIT_CATEGORIES.filter((category) => isEmpty(category) && typical[category]);
  return (
    <FormDialog
      title={`Limity od ${monthYearGenitive(month)}`}
      onClose={onClose}
      build={() => form.read((read) => changeLimits(data.limit, month, forEachCategory((category) => (isEmpty(category) ? null : read.money(category)))))}
    >
      <p>
        Ile najwyżej chcecie wydawać co miesiąc? Puste pole oznacza brak limitu. Wcześniejsze miesiące zostaną bez zmian.
      </p>
      <div className="fields">
        {LIMIT_CATEGORIES.map((category, index) => (
          <TextField
            key={category}
            label={CATEGORY_NAMES[category]}
            type="money"
            autoFocus={index === 0}
            {...(typical[category] ? { hint: `Zwykle ${zl(typical[category])}` } : {})}
            {...form.bind(category)}
          />
        ))}
      </div>
      {missing.length > 0 && (
        <div>
          <button type="button" className="button quiet" onClick={() => missing.forEach((category) => form.set(category, toInput(suggestedLimit(typical[category]!))))}>
            Wpisz typowe kwoty w puste pola
          </button>
        </div>
      )}
    </FormDialog>
  );
}
