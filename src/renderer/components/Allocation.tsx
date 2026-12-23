import { useState } from 'react';
import { ASSET_CLASSES, type Asset } from '../../core/model';
import { allocation, type Share } from '../../core/portfolio';
import { CLASS_NAMES, percent, zl } from '../format';
import { Segmented } from './ui';

/** The colour belongs to the class, so filtering never repaints the others. */
export const classColor = (name: Asset['class']) => `var(--c${ASSET_CLASSES.indexOf(name) + 1})`;
const GAP = 0.7;

export function Allocation({ items }: { items: { name: string; class: Asset['class']; value: number }[] }) {
  const [withProperty, setWithProperty] = useState(true);
  const [active, setActive] = useState<Asset['class'] | null>(null);
  const hasProperty = items.some((item) => item.class === 'property' && item.value > 0);
  const hasOther = items.some((item) => item.class !== 'property' && item.value > 0);
  const all = withProperty || !hasProperty || !hasOther;
  const visible = all ? items : items.filter((item) => item.class !== 'property');
  const shares = allocation(visible);
  const total = shares.reduce((sum, share) => sum + share.value, 0);
  const selected = shares.find((share) => share.class === active);

  let start = 0;
  const arcs = shares.map((share) => {
    const arc = { share, offset: -(start + (shares.length > 1 ? GAP / 2 : 0)) };
    start += share.percent;
    return arc;
  });
  const members = (share: Share) =>
    visible.filter((item) => item.class === share.class && item.value > 0 && item.name !== CLASS_NAMES[share.class]).map((item) => item.name).join(', ');

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="serif">Z czego składa się majątek</h2>
        {hasProperty && hasOther && (
          <Segmented
            label="Zakres podziału"
            value={all ? 'all' : 'rest'}
            options={[
              { value: 'all', label: 'Cały majątek' },
              { value: 'rest', label: 'Bez nieruchomości' },
            ]}
            onChange={(value) => {
              setWithProperty(value === 'all');
              setActive(null);
            }}
          />
        )}
      </div>
      <div className="row" style={{ gap: '24px 44px' }}>
        <div className="donut">
          <svg role="img" aria-label={shares.map((share) => `${CLASS_NAMES[share.class]} ${percent(share.percent)}`).join(', ')} viewBox="0 0 120 120" style={{ display: 'block', width: '100%' }}>
            <circle cx="60" cy="60" r="57" fill="none" stroke="var(--line)" strokeWidth="3" strokeDasharray="1 2" />
            <g transform="rotate(-90 60 60)">
              {arcs.map(({ share, offset }) => (
                <circle
                  key={share.class}
                  className="arc"
                  cx="60"
                  cy="60"
                  r="43"
                  pathLength={100}
                  fill="none"
                  stroke={classColor(share.class)}
                  strokeWidth={active === share.class ? 17 : 13}
                  strokeDasharray={`${shares.length > 1 ? Math.max(0.2, share.percent - GAP) : 100} 200`}
                  strokeDashoffset={offset}
                  opacity={active === null || active === share.class ? 1 : 0.35}
                  onMouseEnter={() => setActive(share.class)}
                  onMouseLeave={() => setActive(null)}
                />
              ))}
            </g>
          </svg>
          <div className="middle">
            <div className="small muted" style={{ maxWidth: 130, lineHeight: 1.2 }}>
              {selected ? CLASS_NAMES[selected.class] : all ? 'Wszystkie aktywa' : 'Bez nieruchomości'}
            </div>
            <div className="serif" style={{ fontSize: selected ? 34 : 26, lineHeight: 1.2, fontWeight: 700 }}>
              {selected ? percent(selected.percent) : zl(total)}
            </div>
            {selected && <div className="small muted">{zl(selected.value)}</div>}
          </div>
        </div>
        <div style={{ flex: '1 1 340px', minWidth: 0 }}>
          {shares.map((share) => (
            <div key={share.class} className={active === share.class ? 'share active' : 'share'} onMouseEnter={() => setActive(share.class)} onMouseLeave={() => setActive(null)}>
              <span className="swatch" style={{ background: classColor(share.class) }} />
              <span className="grow">
                <span className="line-title">{CLASS_NAMES[share.class]}</span>
                <span className="line-note">{members(share)}</span>
              </span>
              <span className="nowrap">{zl(share.value)}</span>
              <strong className="right nowrap" style={{ width: 66 }}>
                {percent(share.percent)}
              </strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
