import { useState } from 'react';
import { isIsoDate, shiftMonths } from '../../core/dates';
import type { Liability, Mutation } from '../../core/model';
import { parseDecimal } from '../../core/money';
import { Icon } from '../components/icons';
import { SelectField, TextField } from '../components/ui';
import { toInput } from '../format';
import { newId, useStore } from '../store';
import { FormDialog } from './FormDialog';
import { useForm } from './useForm';

const showPercent = (value: number) => String(value).replace('.', ',');

/** `start` adds a debt of a kind that was already chosen. */
export function LiabilityForm(props: { liability?: Liability; start?: { kind: Liability['kind']; title: string }; onClose(): void; onRemoved?(): void }) {
  const { liability, start, onClose, onRemoved } = props;
  const { data, today } = useStore();
  const loan = liability && liability.kind !== 'lease' ? liability.loan : null;
  const lease = liability?.kind === 'lease' ? liability.lease : null;
  const form = useForm({
    kind: liability?.kind ?? start?.kind ?? ('mortgage' as Liability['kind']),
    name: liability?.name ?? '',
    firstPayment: liability?.firstPayment ?? shiftMonths(today, 1),
    principal: loan ? toInput(loan.principal) : '',
    months: String(loan?.months ?? lease?.months ?? ''),
    payments: loan?.payments ?? ('equal' as 'equal' | 'decreasing'),
    percent: loan ? showPercent(loan.rates[0]!.percent) : '',
    assetValue: lease ? toInput(lease.assetValue) : '',
    initialFee: lease ? toInput(lease.initialFee) : '0',
    instalment: lease ? toInput(lease.instalment) : '',
    buyout: lease ? toInput(lease.buyout) : '0',
  });
  const [changes, setChanges] = useState(
    () => loan?.rates.slice(1).map((rate) => ({ from: rate.from, percent: showPercent(rate.percent) })) ?? [],
  );
  const [changesError, setChangesError] = useState(false);
  const isLease = form.values.kind === 'lease';

  const build = () => {
    const later = changes.map((change) => ({ from: change.from, percent: parseDecimal(change.percent) ?? -1 }));
    const badChange =
      !isLease &&
      later.some((rate) => !isIsoDate(rate.from) || rate.percent < 0 || rate.percent > 100 || rate.from <= form.values.firstPayment);
    setChangesError(badChange);
    const mutations = form.read((read): Mutation[] => {
      const id = liability?.id ?? newId();
      const common = { id, name: read.text('name'), firstPayment: read.date('firstPayment') };
      if (form.values.kind === 'lease') {
        const terms = {
          assetValue: read.money('assetValue'),
          initialFee: read.money('initialFee', { zero: true }),
          instalment: read.money('instalment'),
          months: read.integer('months', 240),
          buyout: read.money('buyout', { zero: true }),
        };
        return [{ type: 'liability', id, data: { ...common, kind: 'lease', lease: terms } }];
      }
      const terms = {
        principal: read.money('principal'),
        months: read.integer('months', 600),
        payments: form.values.payments,
        rates: [
          { from: common.firstPayment, percent: read.percent('percent') },
          ...later.sort((a, b) => a.from.localeCompare(b.from)),
        ],
        overpayments: loan?.overpayments ?? [],
      };
      return [{ type: 'liability', id, data: { ...common, kind: form.values.kind, loan: terms } }];
    });
    return badChange ? null : mutations;
  };

  return (
    <FormDialog
      title={liability ? 'Edytuj zobowiązanie' : (start?.title ?? 'Dodaj zobowiązanie')}
      build={build}
      onClose={onClose}
      {...(onRemoved && { onRemoved })}
      remove={
        liability && {
          label: 'Usuń',
          confirm: 'Na pewno usunąć razem z historią?',
          mutations: () => [
            { type: 'liability', id: liability.id, data: null },
            ...data.paymentMark
              .filter((mark) => mark.sourceId === liability.id)
              .map((mark): Mutation => ({ type: 'paymentMark', id: mark.id, data: null })),
          ],
        }
      }
    >
      <div className="fields">
        {!liability && !start && (
          <SelectField
            label="Rodzaj"
            {...form.bind('kind')}
            options={[
              { value: 'mortgage', label: 'Kredyt hipoteczny' },
              { value: 'cash', label: 'Kredyt gotówkowy lub raty' },
              { value: 'lease', label: 'Leasing' },
            ]}
          />
        )}
        <TextField label="Nazwa" className="wide" autoFocus {...form.bind('name')} />
      </div>
      {isLease ? (
        <div className="fields">
          <TextField label="Wartość przedmiotu" type="money" {...form.bind('assetValue')} />
          <TextField label="Opłata wstępna" type="money" {...form.bind('initialFee')} />
          <TextField label="Rata miesięczna" type="money" {...form.bind('instalment')} />
          <TextField label="Wykup" type="money" {...form.bind('buyout')} />
          <TextField label="Liczba rat" type="money" {...form.bind('months')} />
          <TextField label="Data pierwszej raty" type="date" {...form.bind('firstPayment')} />
        </div>
      ) : (
        <>
          <div className="fields">
            <TextField label="Kwota do spłaty" type="money" hint="Saldo tuż przed pierwszą ratą z listy." {...form.bind('principal')} />
            <TextField label="Liczba rat" type="money" {...form.bind('months')} />
            <TextField label="Data pierwszej raty" type="date" hint="Dla trwającego kredytu wpisz najbliższą ratę." {...form.bind('firstPayment')} />
          </div>
          <div className="fields">
            <SelectField
              label="Raty"
              {...form.bind('payments')}
              options={[
                { value: 'equal', label: 'Równe' },
                { value: 'decreasing', label: 'Malejące' },
              ]}
            />
            <TextField label="Oprocentowanie roczne, %" type="money" {...form.bind('percent')} />
          </div>
          {changes.map((change, index) => {
            const update = (patch: Partial<typeof change>) =>
              setChanges((list) => list.map((item, position) => (position === index ? { ...item, ...patch } : item)));
            return (
              <div className="fields" key={index}>
                <TextField label="Nowa stopa od" type="date" value={change.from} onChange={(from) => update({ from })} />
                <TextField label="Oprocentowanie roczne, %" type="money" value={change.percent} onChange={(percent) => update({ percent })} />
                <div className="form-end">
                  <button type="button" className="icon-button" aria-label="Usuń zmianę stopy" onClick={() => setChanges((list) => list.filter((_, position) => position !== index))}>
                    <Icon name="close" size={16} />
                  </button>
                </div>
              </div>
            );
          })}
          {changesError && <div className="message error">Każda zmiana stopy potrzebuje daty po pierwszej racie i procentu od 0 do 100.</div>}
          <div>
            <button type="button" className="button quiet" onClick={() => setChanges((list) => [...list, { from: '', percent: '' }])}>
              Dodaj zmianę oprocentowania
            </button>
          </div>
        </>
      )}
    </FormDialog>
  );
}
