const YELLOW = '#f4bb35';
const BROWN = '#5b3a00';

/** At night Grosik sleeps in a nightcap. */
export function isNight(now = new Date()): boolean {
  return now.getHours() >= 22 || now.getHours() < 6;
}

function Leg({ path, other }: { path: string; other?: boolean }) {
  return (
    <g className={other ? 'leg other' : 'leg'}>
      <path d={path} fill="none" stroke={YELLOW} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export function GrosikFace({ asleep = false }: { asleep?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 132">
      <Leg path="M48 98v20h-9" />
      <Leg path="M72 98v20h9" other />
      <circle cx="60" cy="56" r="47" fill={YELLOW} />
      <circle cx="60" cy="56" r="44" fill="none" stroke="#c98a12" strokeWidth="6" strokeDasharray="2 4" />
      <circle cx="60" cy="56" r="37" fill="#ffd25e" />
      {asleep ? (
        <g>
          <path d="M38 52q9 7 18 0M64 52q9 7 18 0" fill="none" stroke={BROWN} strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="72" r="4.5" fill={BROWN} />
          <path d="M24 26Q58 -14 104 22L112 40Q66 8 24 26z" fill="#1b5187" />
          <circle cx="112" cy="42" r="7" fill="#ffffff" />
        </g>
      ) : (
        <g>
          <g className="blink">
            <ellipse cx="47" cy="50" rx="9" ry="11" fill="#ffffff" />
            <ellipse cx="73" cy="50" rx="9" ry="11" fill="#ffffff" />
            <g className="pupils">
              <circle cx="47" cy="51" r="4.5" fill="#2b1b00" />
              <circle cx="73" cy="51" r="4.5" fill="#2b1b00" />
            </g>
          </g>
          <path d="M49 70q11 10 22 0" fill="none" stroke={BROWN} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** Grosik's eyes follow the pointer. */
export function followPointer(event: { clientX: number; clientY: number }): void {
  const style = document.documentElement.style;
  style.setProperty('--eye-x', ((event.clientX / innerWidth - 0.8) * 7).toFixed(1));
  style.setProperty('--eye-y', ((event.clientY / innerHeight - 0.25) * 9).toFixed(1));
}
