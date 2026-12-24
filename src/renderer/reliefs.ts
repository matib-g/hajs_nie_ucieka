import type { Deduction, ZeroTax } from '../core/model';

export const ZERO_TAX_NAMES: Record<ZeroTax['kind'], string> = {
  young: 'Zerowy PIT dla młodych',
  return: 'Zerowy PIT na powrót do Polski',
  senior: 'Zerowy PIT dla pracującego seniora',
};

export const DEDUCTION_NAMES: Record<Deduction['kind'], string> = {
  renovation: 'Termomodernizacja domu',
  donation: 'Darowizny i oddana krew',
  rehabilitation: 'Cele rehabilitacyjne',
  internet: 'Internet',
};
