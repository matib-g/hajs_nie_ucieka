import { z } from 'zod';
import { isIsoDate } from './dates';

const date = z.string().refine(isIsoDate, 'Expected YYYY-MM-DD');
const id = z.string().min(1).max(200);
const name = z.string().trim().min(1).max(120);
/** Whole grosze, capped well below the point where doubles lose precision. */
const money = z.number().int().min(0).max(1e13);
const percent = z.number().min(0).max(100);
const taxYear = z.number().int().min(2000).max(2100);

export const personSchema = z.object({ id, name });

/**
 * What decides how an asset is valued. `foreign` (an account in another currency) and `metal`
 * (anything but gold) are classes of their own, so that a version of the app which does not know
 * them reports an unreadable file instead of counting euros as zlotys or silver as gold.
 */
export const ASSET_CLASSES = ['property', 'fund', 'account', 'car', 'bond', 'gold', 'foreign', 'metal', 'other'] as const;
/** What an asset of these classes is exactly. The other classes need no type. */
export const TYPES_OF = {
  account: ['checking', 'savings', 'deposit'],
  fund: ['etf', 'stock'],
  metal: ['silver', 'platinum', 'palladium'],
} as const satisfies Partial<Record<(typeof ASSET_CLASSES)[number], string[]>>;
export const ASSET_TYPES = [...TYPES_OF.account, ...TYPES_OF.fund, ...TYPES_OF.metal] as const;
export const ACCOUNT_TYPES = ['regular', 'IKE', 'IKZE', 'OKI'] as const;
export const OKI_KINDS = ['investment', 'savings', 'other'] as const;
/** Currencies with a daily rate in table A of the Polish central bank. */
export const FOREIGN_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CZK', 'NOK', 'SEK', 'DKK', 'HUF', 'RON', 'UAH', 'TRY', 'CAD', 'AUD', 'JPY'] as const;
export const CURRENCIES = ['PLN', ...FOREIGN_CURRENCIES] as const;

/** Where the price of a fund or share comes from. GBX is a penny, a hundredth of a pound. */
export const listingSchema = z.object({
  /** Code and exchange, for example VWCE.XETRA. */
  symbol: z.string().max(40).regex(/^[A-Z0-9][A-Z0-9_-]*\.[A-Z]+$/),
  currency: z.enum([...CURRENCIES, 'GBX']),
});

export const assetSchema = z.object({
  id,
  name,
  class: z.enum(ASSET_CLASSES),
  /** Null when nobody has said yet. Missing in data from older versions. */
  type: z.enum(ASSET_TYPES).nullable().default(null),
  /** Where an account is kept. Missing in data from older versions. */
  bank: z.string().trim().min(1).max(60).nullable().default(null),
  account: z.enum(ACCOUNT_TYPES),
  /** Null means the asset belongs to the whole household. */
  personId: id.nullable(),
  currency: z.enum(CURRENCIES),
  /** Only the first two kinds count towards the OKI tax exemption. */
  okiKind: z.enum(OKI_KINDS),
  /** Annual bond rates in percent; the last one applies to all later years. */
  bondRates: z.array(percent).max(40),
  /** Null when the price is typed in. Missing in data from older versions. */
  listing: listingSchema.nullable().default(null),
});

export const assetEventSchema = z.object({
  id,
  assetId: id,
  date,
  /**
   * buy / sell: a transaction; `amount` is what was paid or received in PLN.
   * value: a manual valuation or balance in PLN.
   * price: a price of one unit in the asset's currency.
   * On a foreign account every amount is in the account's currency.
   */
  kind: z.enum(['buy', 'sell', 'value', 'price']),
  amount: money,
  units: z.number().min(0).max(1e9),
});

/** A public market quote in PLN: a currency, or XAU for one gram of pure gold. */
export const quoteSchema = z.object({
  id,
  symbol: z.enum([...FOREIGN_CURRENCIES, 'XAU']),
  date,
  value: z.number().positive().max(1e9),
});

/**
 * A closing price of a listing. It is not part of the shared household: the provider
 * lets only the owner of the key use it, so it stays on the computer that fetched it.
 */
export const marketQuoteSchema = z.object({
  symbol: listingSchema.shape.symbol,
  date,
  price: z.number().positive().max(1e9),
  currency: z.enum(CURRENCIES),
});

const rate = z.object({ from: date, percent });

const loanTerms = z.object({
  /** Balance just before the first instalment listed here. */
  principal: money.min(1),
  months: z.number().int().min(1).max(600),
  payments: z.enum(['equal', 'decreasing']),
  rates: z.array(rate).min(1).max(100),
  overpayments: z
    .array(z.object({ date, amount: money.min(1), effect: z.enum(['shorter', 'lower']) }))
    .max(1000),
});

const leaseTerms = z.object({
  assetValue: money,
  initialFee: money,
  instalment: money.min(1),
  months: z.number().int().min(1).max(240),
  buyout: money,
});

export const liabilitySchema = z.discriminatedUnion('kind', [
  z.object({ id, name, kind: z.literal('mortgage'), firstPayment: date, loan: loanTerms }),
  z.object({ id, name, kind: z.literal('cash'), firstPayment: date, loan: loanTerms }),
  z.object({ id, name, kind: z.literal('lease'), firstPayment: date, lease: leaseTerms }),
]);

const businessTerms = z.object({
  /** Monthly costs without social contributions. */
  costs: money,
  tax: z.discriminatedUnion('form', [
    z.object({ form: z.enum(['scale', 'linear']) }),
    z.object({ form: z.literal('lump'), rate: percent }),
  ]),
  /** none: only the health contribution is due, for example next to a full-time job. */
  social: z.discriminatedUnion('kind', [
    z.object({ kind: z.enum(['none', 'reduced', 'full']) }),
    z.object({ kind: z.literal('custom'), base: money }),
  ]),
  /** Whether the voluntary sickness contribution is paid. */
  sickness: z.boolean(),
});

const incomeFields = { id, name, personId: id, monthly: money, from: date, to: date.nullable() };

export const incomeSchema = z.discriminatedUnion('kind', [
  z.object({ ...incomeFields, kind: z.enum(['employment', 'rental', 'other']) }),
  /** `monthly` is revenue without VAT. */
  z.object({ ...incomeFields, kind: z.literal('business'), business: businessTerms }),
]);

export const EXPENSE_CATEGORIES = ['home', 'food', 'transport', 'instalments', 'fun', 'other'] as const;

export const expenseSchema = z.object({
  id,
  name,
  category: z.enum(EXPENSE_CATEGORIES),
  amount: money.min(1),
  /** Date of the only or the first occurrence. */
  date,
  /** Day of the month to aim for when the first date fell on a shorter month. */
  day: z.number().int().min(1).max(31).nullable(),
  /** Months between occurrences; 0 means one-off. */
  every: z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(12)]),
  /** Last day on which the expense may occur. */
  until: date.nullable(),
});

/** Instalments have no limit, because the contract sets their amount. */
export const LIMIT_CATEGORIES = ['home', 'food', 'transport', 'fun', 'other'] as const satisfies Expense['category'][];

/** The most to spend on a category every month, from the month of `from` until the next entry for that category. */
export const limitSchema = z.object({
  id,
  category: z.enum(LIMIT_CATEGORIES),
  /** The first day of a month. */
  from: date,
  /** Null ends the limit. */
  amount: money.min(1).nullable(),
});

/** Overrides whether one occurrence of an expense or an instalment was paid. */
export const paymentMarkSchema = z.object({ id, sourceId: id, date, paid: z.boolean() });

export const contributionSchema = z.object({
  id,
  personId: id,
  account: z.enum(['IKE', 'IKZE']),
  date,
  amount: money.min(1),
});

export const goalSchema = z.object({
  id,
  name,
  target: money.min(1),
  due: date.nullable(),
  /** The goal follows the value of these assets. When empty, it is the sum of its own entries. */
  assetIds: z.array(id).max(100),
  /** Day on which the family finished the goal. */
  closed: date.nullable(),
});

/** Marks money the family already has as meant for a goal, so it never changes the net worth. */
export const goalEntrySchema = z.object({
  id,
  goalId: id,
  date,
  kind: z.enum(['deposit', 'withdrawal']),
  amount: money.min(1),
});

/** A child the family can claim the child tax credit for. */
export const childSchema = z.object({
  id,
  name,
  birthDate: date,
  /** Who claims the credit: both parents, or the one who raises the child alone. */
  parentIds: z.array(id).min(1).max(2),
  /** Last day of school or studies, when they continue after the age of 18. */
  studyUntil: date.nullable(),
  /** A certified disability lifts the income limit for one child and the age limit. */
  disabled: z.boolean(),
});

/** A reason why a person's pay is free of income tax up to a yearly limit. Families with four children get it without an entry. */
export const zeroTaxSchema = z.discriminatedUnion('kind', [
  z.object({ id, personId: id, kind: z.literal('young'), birthDate: date }),
  /** Moved back to Poland. Lasts four calendar years. */
  z.object({ id, personId: id, kind: z.literal('return'), firstYear: taxYear }),
  /** Works after reaching the retirement age without taking the pension. */
  z.object({ id, personId: id, kind: z.literal('senior'), from: date }),
]);

export const DEDUCTION_KINDS = ['renovation', 'donation', 'rehabilitation', 'internet'] as const;

/** A yearly amount that lowers the taxed income. */
export const deductionSchema = z.object({
  id,
  personId: id,
  kind: z.enum(DEDUCTION_KINDS),
  year: taxYear,
  amount: money.min(1),
});

export const taxSettingsSchema = z.object({
  id: z.literal('tax'),
  joint: z.boolean(),
  deductIkze: z.boolean(),
});

export const schemas = {
  person: personSchema,
  asset: assetSchema,
  assetEvent: assetEventSchema,
  quote: quoteSchema,
  liability: liabilitySchema,
  income: incomeSchema,
  expense: expenseSchema,
  limit: limitSchema,
  paymentMark: paymentMarkSchema,
  contribution: contributionSchema,
  goal: goalSchema,
  goalEntry: goalEntrySchema,
  taxSettings: taxSettingsSchema,
  child: childSchema,
  zeroTax: zeroTaxSchema,
  deduction: deductionSchema,
};

export type Person = z.infer<typeof personSchema>;
export type Asset = z.infer<typeof assetSchema>;
/** The most exact name of what an asset is. A class stands for itself when it has no types, or when the type is unknown. */
export type AssetKind = Asset['class'] | NonNullable<Asset['type']>;
export type AssetEvent = z.infer<typeof assetEventSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type Listing = z.infer<typeof listingSchema>;
export type MarketQuote = z.infer<typeof marketQuoteSchema>;
export type LoanTerms = z.infer<typeof loanTerms>;
export type Liability = z.infer<typeof liabilitySchema>;
export type Loan = Extract<Liability, { loan: LoanTerms }>;
export type Lease = Extract<Liability, { kind: 'lease' }>;
export type Income = z.infer<typeof incomeSchema>;
export type Business = Extract<Income, { kind: 'business' }>;
export type Expense = z.infer<typeof expenseSchema>;
export type Limit = z.infer<typeof limitSchema>;
export type PaymentMark = z.infer<typeof paymentMarkSchema>;
export type Contribution = z.infer<typeof contributionSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type GoalEntry = z.infer<typeof goalEntrySchema>;
export type TaxSettings = z.infer<typeof taxSettingsSchema>;
export type Child = z.infer<typeof childSchema>;
export type ZeroTax = z.infer<typeof zeroTaxSchema>;
export type Deduction = z.infer<typeof deductionSchema>;

export type EntityType = keyof typeof schemas;
export type EntityOf<T extends EntityType> = z.infer<(typeof schemas)[T]>;
export type AnyEntity = EntityOf<EntityType>;
export type Household = { [T in EntityType]: EntityOf<T>[] } & {
  /** Known only to this computer and never saved with the rest. */
  marketQuote: MarketQuote[];
};
export type Prices = Pick<Household, 'quote' | 'marketQuote'>;

export const kindOf = ({ class: name, type }: Pick<Asset, 'class' | 'type'>): AssetKind => type ?? name;

/** The other way round, for a form that asks only for the kind. */
export function fromKind(kind: AssetKind): Pick<Asset, 'class' | 'type'> {
  const type = ASSET_TYPES.find((item) => item === kind) ?? null;
  const parent = Object.entries(TYPES_OF).find(([, types]) => (types as readonly string[]).includes(kind))?.[0];
  return { class: (parent ?? kind) as Asset['class'], type };
}

/**
 * Whether the asset was saved before its class had types, so the family can still say what it is.
 * An IKE, IKZE or OKI account entered as one balance is fine without a type.
 */
export const needsType = (asset: Pick<Asset, 'class' | 'type' | 'account'>): boolean =>
  asset.type === null && (asset.class === 'account' ? asset.account === 'regular' : asset.class in TYPES_OF);

export const ENTITY_TYPES = Object.keys(schemas) as EntityType[];

export function emptyHousehold(): Household {
  return { ...Object.fromEntries(ENTITY_TYPES.map((type) => [type, []])), marketQuote: [] } as unknown as Household;
}

/** One save: `data` is null when the entity is deleted. */
export const mutationSchema = z
  .object({ type: z.enum(ENTITY_TYPES as [EntityType, ...EntityType[]]), id, data: z.unknown() })
  .transform((value, context) => {
    if (value.data === null) return { type: value.type, id: value.id, data: null };
    const parsed = schemas[value.type].safeParse(value.data);
    if (!parsed.success || parsed.data.id !== value.id) {
      context.addIssue({ code: 'custom', message: `Invalid ${value.type}` });
      return z.NEVER;
    }
    return { type: value.type, id: value.id, data: parsed.data as AnyEntity };
  });

export type Mutation = { type: EntityType; id: string; data: AnyEntity | null };
