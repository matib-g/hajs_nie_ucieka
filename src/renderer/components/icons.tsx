import { kindOf, type Asset, type AssetKind, type Income, type Liability } from '../../core/model';

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  building: 'M5 21V4h10v17M15 9h4v12M3 21h18M8 8h4M8 12h4M8 16h4',
  chart: 'M3 3v18h18M7 15l4-5 3 3 6-7',
  wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-4v4M16 13.5h2',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2',
  paper: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
  gold: 'M3 18l2.5-8h13L21 18zM8 10l1-4h6l1 4',
  coins: 'M12 8c4 0 7-1.1 7-2.5S16 3 12 3 5 4.1 5 5.5 8 8 12 8zM5 5.5v6C5 12.9 8 14 12 14s7-1.1 7-2.5v-6M5 11.5v6C5 18.9 8 20 12 20s7-1.1 7-2.5v-6',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4M12 15v2',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  watch: 'M12 17a5 5 0 100-10 5 5 0 000 10zM9 7.5L9.5 3h5l.5 4.5M9 16.5l.5 4.5h5l.5-4.5M12 9.8V12l1.5 1',
  percent: 'M19 5L5 19M7 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM17 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  briefcase: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0M10 20v-5h4v5',
  child: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9 10v.5M15 10v.5M8.5 14.5a4 4 0 007 0M12 3c-1.5 1-1.5 2.5 0 3',
  plus: 'M12 5v14M5 12h14',
  race: 'M5 21V4M5 5h13l-3 4 3 4H5',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  jar: 'M8 3h8v3H8zM8 6c-2 1-3 2.5-3 5v7a3 3 0 003 3h8a3 3 0 003-3v-7c0-2.5-1-4-3-5M5 13h14',
  key: 'M8 19a4 4 0 100-8 4 4 0 000 8zM11 12l9-9M16 7l3 3M13.5 9.5l2 2',
  unlocked: 'M5 11h14v10H5zM8 11V7a4 4 0 017.5-2M12 15v2',
  people: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 010 6M18 14.5c2.3.8 3.5 2.7 3.5 5.5',
  cloud: 'M7 19a4.5 4.5 0 01-.6-9A6 6 0 0118 9.5a4.8 4.8 0 01-.5 9.5z',
  laptop: 'M5 5h14v10H5zM2 19h20',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

const KIND_ICONS: Record<AssetKind, IconName> = {
  property: 'home',
  fund: 'chart',
  etf: 'chart',
  stock: 'briefcase',
  account: 'wallet',
  checking: 'wallet',
  savings: 'coins',
  deposit: 'lock',
  foreign: 'globe',
  car: 'car',
  bond: 'paper',
  gold: 'gold',
  metal: 'gold',
  silver: 'gold',
  platinum: 'gold',
  palladium: 'gold',
  other: 'watch',
};
export const assetIcon = (asset: Pick<Asset, 'class' | 'type'>): IconName => KIND_ICONS[kindOf(asset)];

export const LIABILITY_ICONS: Record<Liability['kind'], IconName> = { mortgage: 'home', cash: 'percent', lease: 'car' };

export const INCOME_ICONS: Record<Income['kind'], IconName> = { employment: 'briefcase', rental: 'building', business: 'store', other: 'plus' };
