import type { Loan } from '../../core/model';
import { SelectField, TextField } from '../components/ui';
import { useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

/** Records an overpayment that really happened. Trying out plans is the calculator's job. */
export function OverpaymentForm({ loan, onClose }: { loan: Loan; onClose(): void }) {
  const { today } = useStore();
  const form = useForm({ date: today, amount: '', effect: 'shorter' as 'shorter' | 'lower' });
  return (
    <FormDialog
      title="Zapisz nadpłatę"
      onClose={onClose}
      build={() =>
        form.read((read) => {
          const date = read.date('date');
          if (date > today) read.fail('date', 'Data nie może być z przyszłości.');
          if (date < loan.firstPayment) read.fail('date', 'Data nie może być wcześniejsza niż pierwsza rata.');
          const item = { date, amount: read.money('amount'), effect: form.values.effect };
          const terms = { ...loan.loan, overpayments: [...loan.loan.overpayments, item] };
          return [{ type: 'liability' as const, id: loan.id, data: { ...loan, loan: terms } }];
        })
      }
    >
      <div className="fields">
        <TextField label="Data" type="date" {...form.bind('date')} />
        <TextField label="Kwota" type="money" autoFocus {...form.bind('amount')} />
        <SelectField
          label="Efekt"
          {...form.bind('effect')}
          options={[
            { value: 'shorter', label: 'Krótszy okres' },
            { value: 'lower', label: 'Niższa rata' },
          ]}
        />
      </div>
    </FormDialog>
  );
}
