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
  business: BusinessRules;
  reliefs: ReliefRules;
}

export interface ReliefRules {
  /** Monthly credit for the first, second, third and every further child. */
  child: [number, number, number, number];
  /** Yearly income of the parents above which one healthy child gives no credit. */
  oneChildIncomeLimit: number;
  /** Yearly revenue free of tax, shared by all reasons for the zero tax. */
  zeroTaxLimit: number;
  /** The most that can be deducted by one person. */
  renovationLimit: number;
  internetLimit: number;
  /** Whether a person can deduct internet costs for the first time. */
  internetOpen: boolean;
  /** Donations up to this percent of yearly income. */
  donationPercent: number;
  /** What one donated litre of blood is worth. */
  bloodPerLitre: number;
}

export interface BusinessRules {
  minimumWage: number;
  /** Monthly contribution bases: 60% of the forecast average pay and 30% of the minimum wage. */
  fullBase: number;
  reducedBase: number;
  pensionRate: number;
  disabilityRate: number;
  sicknessRate: number;
  accidentRate: number;
  /** Due only when the base is at least the minimum wage. */
  labourFundRate: number;
  scaleHealthRate: number;
  linearHealthRate: number;
  /** The lowest monthly health contribution on the scale and the linear tax. It changes in February. */
  minimumHealth: { january: number; later: number };
  linearRate: number;
  /** The most health contributions that can lower the linear tax base in a year. */
  linearHealthLimit: number;
  /** Monthly health contribution on the lump sum, by yearly revenue after social contributions. */
  lumpHealth: { upTo: number; amount: number }[];
  /** The year the amounts above were announced for. */
  lumpHealthYear: number;
  /** Percent of paid health contributions that lowers revenue taxed with the lump sum. */
  lumpHealthDeduction: number;
  ikzeLimit: number;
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
  business: {
    minimumWage: 4_806 * PLN,
    fullBase: 5_652 * PLN,
    reducedBase: 144_180,
    pensionRate: 19.52,
    disabilityRate: 8,
    sicknessRate: 2.45,
    accidentRate: 1.67,
    labourFundRate: 2.45,
    scaleHealthRate: 9,
    linearHealthRate: 4.9,
    minimumHealth: { january: 31_496, later: 43_254 },
    linearRate: 19,
    linearHealthLimit: 14_100 * PLN,
    lumpHealth: [
      { upTo: 60_000 * PLN, amount: 49_835 },
      { upTo: 300_000 * PLN, amount: 83_058 },
      { upTo: Infinity, amount: 149_504 },
    ],
    lumpHealthYear: 2026,
    lumpHealthDeduction: 50,
    ikzeLimit: 16_956 * PLN,
  },
  reliefs: {
    child: [9_267, 9_267, 16_667, 22_500],
    oneChildIncomeLimit: 112_000 * PLN,
    zeroTaxLimit: 85_528 * PLN,
    renovationLimit: 53_000 * PLN,
    internetLimit: 760 * PLN,
    internetOpen: true,
    donationPercent: 6,
    bloodPerLitre: 130 * PLN,
  },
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
    business: {
      ...rules2026.business,
      minimumWage: 4_950 * PLN,
      fullBase: 601_980,
      reducedBase: 1_485 * PLN,
      minimumHealth: { january: 43_254, later: 44_550 },
      linearHealthLimit: 15_100 * PLN,
      ikzeLimit: 1_805_940,
    },
    reliefs: { ...rules2026.reliefs, internetOpen: false, bloodPerLitre: 260 * PLN },
  },
];

export const TAX_YEARS = RULES.map((rules) => rules.year);

/** Null when the rules for that year are not known. Never guess them from another year. */
export function taxRules(year: number): TaxRules | null {
  return RULES.find((rules) => rules.year === year) ?? null;
}
