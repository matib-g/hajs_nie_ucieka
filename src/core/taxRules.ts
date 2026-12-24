/**
 * Polish tax rules by year. Every value and its source is described in
 * docs/zasady-podatkowe.md. Add a new year there first, then here.
 * Percentages are plain percents, money is in grosze.
 */
export interface TaxRules {
  year: number;
  threshold: number;
  lowerRate: number;
  upperRate: number;
  taxReduction: number;
  monthlyEmploymentCosts: number;
  pensionRate: number;
  disabilityRate: number;
  sicknessRate: number;
  healthRate: number;
  /** Yearly pay above this is free of pension and disability contributions. */
  contributionCap: number;
  rentalThreshold: number;
  rentalLowerRate: number;
  rentalUpperRate: number;
  ikeLimit: number;
  ikzeLimit: number;
  /** Tax on interest and on profit from funds and shares held outside IKE, IKZE and OKI. */
  capitalGainsRate: number;
  /** Tax on the whole IKZE payout after the age of 65. */
  ikzePayoutRate: number;
  oki: { exemption: number; savingsExemption: number; rate: number } | null;
}

const PLN = 100;

const rules2026: TaxRules = {
  year: 2026,
  threshold: 120_000 * PLN,
  lowerRate: 12,
  upperRate: 32,
  taxReduction: 3_600 * PLN,
  monthlyEmploymentCosts: 250 * PLN,
  pensionRate: 9.76,
  disabilityRate: 1.5,
  sicknessRate: 2.45,
  healthRate: 9,
  contributionCap: 282_600 * PLN,
  rentalThreshold: 100_000 * PLN,
  rentalLowerRate: 8.5,
  rentalUpperRate: 12.5,
  ikeLimit: 28_260 * PLN,
  ikzeLimit: 11_304 * PLN,
  capitalGainsRate: 19,
  ikzePayoutRate: 10,
  oki: null,
};

const RULES: TaxRules[] = [
  rules2026,
  {
    ...rules2026,
    year: 2027,
    contributionCap: 300_990 * PLN,
    ikeLimit: 30_099 * PLN,
    ikzeLimit: 1_203_960,
    oki: { exemption: 100_000 * PLN, savingsExemption: 25_000 * PLN, rate: 0.85 },
  },
];

export const TAX_YEARS = RULES.map((rules) => rules.year);

/** Null when the rules for that year are not known. Never guess them from another year. */
export function taxRules(year: number): TaxRules | null {
  return RULES.find((rules) => rules.year === year) ?? null;
}
