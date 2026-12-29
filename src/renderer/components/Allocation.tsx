import { useState } from 'react';
import type { Asset, AssetKind } from '../../core/model';
import { allocation, groupOf, GROUPS, type Group } from '../../core/portfolio';
import { GROUP_NAMES, KIND_PLURALS, percent, zl } from '../format';
import { Segmented } from './ui';

/** The colour belongs to the group, so filtering never repaints the others. */
export const groupColor = (group: Group) => `var(--c${GROUPS.indexOf(group) + 1})`;
const GAP = 0.7;

type Item = Pick<Asset, 'class' | 'type' | 'name'> & { value: number };
/** A group, or one kind of asset inside it. */
interface Active {
  group: Group;
  kind: AssetKind | null;
}

export function Allocation({ items }: { items: Item[] }) {
  const [withProperty, setWithProperty] = useState(true);
  const [active, setActive] = useState<Active | null>(null);
  const hasProperty = items.some((item) => item.class === 'property' && item.value > 0);
  const hasOther = items.some((item) => item.class !== 'property' && item.value > 0);
  const all = withProperty || !hasProperty || !hasOther;
  const visible = all ? items : items.filter((item) => item.class !== 'property');
  const shares = allocation(visible);
  const total = shares.reduce((sum, share) => sum + share.value, 0);

  /** A group with one kind of asset is called by that kind, because "Lokaty" says more than "Konta i lokaty". */
  const nameOf = ({ group, parts }: (typeof shares)[number]) =>
    parts.length === 1 && (group === 'account' || group === 'fund') && parts[0]!.kind !== group ? KIND_PLURALS[parts[0]!.kind] : GROUP_NAMES[group];
  const isActive = (group: Group, kind: AssetKind) => active?.group === group && (active.kind === null || active.kind === kind);
  const activeShare = shares.find((share) => share.group === active?.group);
  const activePart = activeShare?.parts.find((part) => part.kind === active?.kind);
  const selected = activeShare && { name: activePart ? KIND_PLURALS[activePart.kind] : nameOf(activeShare), ...(activePart ?? activeShare) };

  // Kinds of one group share its colour and are told apart by the gaps.
  const pieces = shares.flatMap((share) => share.parts.map((part) => ({ group: share.group, ...part })));
  let start = 0;
  const arcs = pieces.map((piece) => {
    const arc = { piece, offset: -(start + (pieces.length > 1 ? GAP / 2 : 0)) };
    start += piece.percent;
    return arc;
  });
  const members = (group: Group, name: string) =>
    visible.filter((item) => groupOf(item) === group && item.value > 0 && item.name !== name).map((item) => item.name).join(', ');
  const hover = (next: Active) => ({ onMouseEnter: () => setActive(next), onMouseLeave: () => setActive(null) });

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
          <svg role="img" aria-label={shares.map((share) => `${nameOf(share)} ${percent(share.percent)}`).join(', ')} viewBox="0 0 120 120" style={{ display: 'block', width: '100%' }}>
            <circle cx="60" cy="60" r="57" fill="none" stroke="var(--line)" strokeWidth="3" strokeDasharray="1 2" />
            <g transform="rotate(-90 60 60)">
              {arcs.map(({ piece, offset }) => (
                <circle
                  key={`${piece.group} ${piece.kind}`}
                  className="arc"
                  cx="60"
                  cy="60"
                  r="43"
                  pathLength={100}
                  fill="none"
                  stroke={groupColor(piece.group)}
                  strokeWidth={isActive(piece.group, piece.kind) ? 17 : 13}
                  strokeDasharray={`${pieces.length > 1 ? Math.max(0.2, piece.percent - GAP) : 100} 200`}
                  strokeDashoffset={offset}
                  opacity={active === null || isActive(piece.group, piece.kind) ? 1 : 0.35}
                  {...hover({ group: piece.group, kind: piece.kind })}
                />
              ))}
            </g>
          </svg>
          <div className="middle">
            <div className="small muted" style={{ maxWidth: 130, lineHeight: 1.2 }}>
              {selected ? selected.name : all ? 'Wszystkie aktywa' : 'Bez nieruchomości'}
            </div>
            <div className="serif" style={{ fontSize: selected ? 34 : 26, lineHeight: 1.2, fontWeight: 700 }}>
              {selected ? percent(selected.percent) : zl(total)}
            </div>
            {selected && <div className="small muted">{zl(selected.value)}</div>}
          </div>
        </div>
        <div style={{ flex: '1 1 340px', minWidth: 0 }}>
          {shares.map((share) => (
            <div key={share.group} data-testid={`share-${share.group}`}>
              <div className={active?.group === share.group && active.kind === null ? 'share active' : 'share'} {...hover({ group: share.group, kind: null })}>
                <span className="swatch" style={{ background: groupColor(share.group) }} />
                <span className="grow">
                  <span className="line-title">{nameOf(share)}</span>
                  {share.parts.length === 1 && <span className="line-note">{members(share.group, nameOf(share))}</span>}
                </span>
                <span className="nowrap">{zl(share.value)}</span>
                <strong className="right nowrap" style={{ width: 66 }}>
                  {percent(share.percent)}
                </strong>
              </div>
              {share.parts.length > 1 &&
                share.parts.map((part) => (
                  <div
                    key={part.kind}
                    className={active?.group === share.group && active.kind === part.kind ? 'share part active' : 'share part'}
                    {...hover({ group: share.group, kind: part.kind })}
                  >
                    <span className="grow">{KIND_PLURALS[part.kind]}</span>
                    <span className="nowrap">{zl(part.value)}</span>
                    <span className="right nowrap" style={{ width: 66 }}>
                      {percent(part.percent)}
                    </span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
