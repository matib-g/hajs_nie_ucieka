import { useState } from 'react';
import { isIsoDate } from '../../core/dates';
import { parseDecimal, parseMoney } from '../../core/money';

type Errors<T> = Partial<Record<keyof T, string>>;

/** Collects the first error of every field while reading a form. */
export class Reader<T extends Record<string, string>> {
  readonly errors: Errors<T> = {};

  constructor(private readonly values: T) {}

  get ok(): boolean {
    return Object.keys(this.errors).length === 0;
  }

  fail(key: keyof T, message: string): void {
    this.errors[key] ??= message;
  }

  text(key: keyof T): string {
    const value = this.values[key]!.trim();
    if (!value) this.fail(key, 'Wpisz nazwę.');
    else if (value.length > 120) this.fail(key, 'Nazwa może mieć najwyżej 120 znaków.');
    return value;
  }

  date(key: keyof T): string {
    const value = this.values[key]!;
    if (!isIsoDate(value)) this.fail(key, 'Wybierz datę.');
    return value;
  }

  money(key: keyof T, options: { zero?: boolean } = {}): number {
    const value = parseMoney(this.values[key]!);
    if (value === null || value < 0 || value > 1e13) this.fail(key, 'Wpisz kwotę, na przykład 1250,50.');
    else if (value === 0 && !options.zero) this.fail(key, 'Kwota musi być większa od zera.');
    return value ?? 0;
  }

  units(key: keyof T): number {
    const value = parseDecimal(this.values[key]!);
    if (value === null || value <= 0 || value > 1e9) this.fail(key, 'Wpisz liczbę większą od zera.');
    return value ?? 0;
  }

  integer(key: keyof T, max: number): number {
    const value = parseDecimal(this.values[key]!);
    if (value === null || !Number.isInteger(value) || value < 1 || value > max) this.fail(key, `Wpisz liczbę od 1 do ${max}.`);
    return value ?? 1;
  }

  percent(key: keyof T): number {
    const value = parseDecimal(this.values[key]!.replace('%', ''));
    if (value === null || value < 0 || value > 100) this.fail(key, 'Wpisz procent, na przykład 7,25.');
    return value ?? 0;
  }
}

export function useForm<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors<T>>({});
  const set = <K extends keyof T>(key: K, value: T[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  return {
    values,
    set,
    /** Props for a field component. */
    bind: <K extends keyof T & string>(key: K) => ({
      name: key,
      value: values[key],
      error: errors[key],
      onChange: (value: T[K]) => set(key, value),
    }),
    /** Runs `build`; returns its result, or null after showing the errors. */
    read<R>(build: (reader: Reader<T>) => R): R | null {
      const reader = new Reader(values);
      const result = build(reader);
      setErrors(reader.errors);
      return reader.ok ? result : null;
    },
  };
}
