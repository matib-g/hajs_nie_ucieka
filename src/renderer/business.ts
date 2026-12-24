import type { Business } from '../core/model';
import { number, zlGr } from './format';

export type BusinessTerms = Business['business'];

export const taxFormName = (tax: BusinessTerms['tax']) =>
  tax.form === 'lump' ? `ryczałt ${number(tax.rate)}%` : { scale: 'skala podatkowa', linear: 'podatek liniowy' }[tax.form];

export const SOCIAL_NAMES: Record<BusinessTerms['social']['kind'], string> = {
  full: 'pełne składki',
  reduced: 'preferencyjne składki',
  custom: 'Mały ZUS Plus',
  none: 'tylko zdrowotna',
};

/** Everything about a business in one line, to compare two versions of it. */
export const describeBusiness = ({ costs, tax, social, sickness }: BusinessTerms) =>
  [
    `koszty ${zlGr(costs)}`,
    taxFormName(tax),
    SOCIAL_NAMES[social.kind] + (social.kind === 'custom' ? ` od ${zlGr(social.base)}` : ''),
    ...(social.kind === 'none' ? [] : [sickness ? 'z chorobową' : 'bez chorobowej']),
  ].join(', ');
