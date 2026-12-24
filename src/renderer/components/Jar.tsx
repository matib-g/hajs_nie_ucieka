/** Coins lie in rows of six and five, from the bottom up. */
const COINS = Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: row % 2 ? 5 : 6 }, (_, column) => ({ x: 20 + column * 12 + (row % 2) * 6, y: 107 - row * 10 })),
).flat();

/** Full only when the goal is reached, and never empty once anything is saved. */
export function coinsFor(percent: number): number {
  if (percent <= 0) return 0;
  if (percent >= 100) return COINS.length;
  return Math.min(COINS.length - 1, Math.max(1, Math.round((percent / 100) * COINS.length)));
}

/** A jar that fills up with coins. The amounts next to it say the same in words. */
export function Jar({ percent }: { percent: number }) {
  return (
    <svg className="jar" aria-hidden="true" viewBox="0 0 100 122" width="100%">
      <path d="M22 16C12 20 8 27 8 36v68c0 8 5 13 13 13h58c8 0 13-5 13-13V36c0-9-4-16-14-20z" fill="currentColor" fillOpacity="0.09" stroke="currentColor" strokeWidth="2.5" />
      {COINS.slice(0, coinsFor(percent)).map((coin, index) => (
        <circle key={index} className="drop" style={{ animationDelay: `${index * 14}ms` }} cx={coin.x} cy={coin.y} r="6.4" fill="#f4bb35" stroke="#c98a12" strokeWidth="1.6" />
      ))}
      <rect x="19" y="5" width="62" height="11" rx="4" fill="var(--jar-lid, var(--accent))" />
      <path d="M17 40v44" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
