import type { ReactNode } from 'react';

/** A guilloche rosette, like the ones printed on banknotes. */
export function rosette(petals: number, depth: number, copies: number): string {
  let path = '';
  for (let copy = 0; copy < copies; copy++) {
    for (let step = 0; step <= 220; step++) {
      const angle = (step / 220) * 2 * Math.PI;
      const radius =
        58 +
        depth * Math.sin(petals * angle + (copy / copies) * 2 * Math.PI) +
        depth * 0.5 * Math.cos(2 * petals * angle);
      path += `${step ? 'L' : 'M'}${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
    }
  }
  return path;
}

const PATTERNS = {
  wealth: rosette(9, 22, 9),
  debts: rosette(5, 28, 9),
  accounts: rosette(14, 18, 8),
  income: rosette(7, 24, 10),
  expenses: rosette(11, 20, 9),
  goals: rosette(8, 26, 9),
  simulation: rosette(6, 30, 8),
};

export function Hero({ pattern, children }: { pattern: keyof typeof PATTERNS; children: ReactNode }) {
  return (
    <section className="hero">
      <svg className="guilloche" aria-hidden="true" viewBox="-100 -100 200 200">
        <path d={PATTERNS[pattern]} fill="none" stroke="#ffffff" strokeWidth="0.35" opacity="0.36" />
      </svg>
      <div className="hero-body">{children}</div>
    </section>
  );
}

export function Stats({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <div className="stats">
      {items.map((item) => (
        <div key={item.label}>
          <div className="label">{item.label}</div>
          <div className="value serif">{item.value}</div>
          {item.note && <div className="small">{item.note}</div>}
        </div>
      ))}
    </div>
  );
}
