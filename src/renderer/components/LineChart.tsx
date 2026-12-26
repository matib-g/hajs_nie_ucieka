import { useState } from 'react';
import type { IsoDate } from '../../core/dates';
import { longDate, monthYear, zl } from '../format';

/** Three round grid values that cover the data. */
function scaleFor(low: number, high: number): { bottom: number; step: number } {
  const half = Math.max(100, (high - low) / 2);
  const power = 10 ** Math.floor(Math.log10(half));
  for (const factor of [1, 2, 2.5, 5, 10, 20, 25, 50]) {
    const step = factor * power;
    const bottom = Math.floor(low / step) * step;
    if (bottom + 2 * step >= high) return { bottom, step };
  }
  return { bottom: low, step: half };
}

function tick(grosze: number): string {
  const value = grosze / 100;
  if (Math.abs(value) >= 1_000_000) return `${String(value / 1_000_000).replace('.', ',')} mln`;
  if (Math.abs(value) >= 10_000) return `${String(value / 1000).replace('.', ',').replace('-', '−')} tys.`;
  return zl(grosze).replace(/\u00a0zł$/, '');
}

export interface ChartPoint {
  date: IsoDate;
  value: number;
}

export function LineChart(props: { points: ChartPoint[]; label: string; marks?: number[]; milestone?: { index: number; label: string } | null }) {
  const { points, marks = [], milestone } = props;
  const [hovered, setHovered] = useState<number | null>(null);
  const last = points.length - 1;
  const values = points.map((point) => point.value);
  const { bottom, step } = scaleFor(Math.min(...values), Math.max(...values));
  const x = (index: number) => (last === 0 ? 100 : (index / last) * 100);
  const y = (value: number) => 96 - ((value - bottom) / (2 * step)) * 92;
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(2)} ${y(point.value).toFixed(2)}`).join('');
  const shown = Math.min(hovered ?? last, last);
  const current = points[shown]!;
  const at = (index: number) => ({ left: `${x(index)}%`, top: `${y(points[index]!.value)}%` });
  const shiftX = shown > last / 2 ? 'calc(-100% - 14px)' : '14px';
  const shiftY = y(current.value) > 25 ? '-74px' : '20px';

  return (
    <div className="chart">
      <div className="scale" aria-hidden="true">
        <span>{tick(bottom + 2 * step)}</span>
        <span>{tick(bottom + step)}</span>
        <span>{tick(bottom)}</span>
      </div>
      <div className="grow">
        <div
          className="plot"
          tabIndex={0}
          role="slider"
          aria-label={props.label}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={shown}
          aria-valuetext={`${longDate(current.date)}: ${zl(current.value)}`}
          onKeyDown={(event) => {
            const target = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: last }[event.key];
            if (target === undefined) return;
            // Home and End would also scroll the page.
            event.preventDefault();
            setHovered(Math.max(0, Math.min(last, target)));
          }}
          onBlur={() => setHovered(null)}
          onMouseLeave={() => setHovered(null)}
          onMouseMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setHovered(Math.max(0, Math.min(last, Math.round(((event.clientX - box.left) / box.width) * last))));
          }}
        >
          <div className="reveal" key={points[0]!.date}>
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 4H100M0 50H100M0 96H100" stroke="var(--line)" vectorEffect="non-scaling-stroke" fill="none" />
              <path d={`${line}L100 96L${x(0)} 96Z`} fill="var(--accent)" opacity="0.12" />
              <path d={line} stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none" />
            </svg>
            {marks.map((index) => (
              <div key={index} className="dot mark" style={at(index)} />
            ))}
            {milestone && (
              <>
                <div className="milestone-label" style={at(milestone.index)}>
                  {milestone.label}
                </div>
                <div className="dot milestone" style={at(milestone.index)} />
              </>
            )}
          </div>
          <div className="dot" style={at(shown)} />
          <div className="tooltip" style={{ ...at(shown), transform: `translate(${shiftX}, ${shiftY})` }}>
            <div>{shown === last ? longDate(current.date) : monthYear(current.date)}</div>
            <strong>{zl(current.value)}</strong>
          </div>
        </div>
        <div className="ends">
          <span>{monthYear(points[0]!.date)}</span>
          <span>{monthYear(points[last]!.date)}</span>
        </div>
      </div>
    </div>
  );
}
