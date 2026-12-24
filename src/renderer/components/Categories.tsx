import type { CategoryBudget } from '../../core/limits';
import { CATEGORY_NAMES, plural, zl, zlGr } from '../format';

/** Whole zlotys, unless that would hide a difference smaller than one. */
const short = (grosze: number) => (grosze > 0 && grosze < 100 ? zlGr(grosze) : zl(grosze));

/** One sentence about a limit. Null for a category without one. */
export function limitNote({ limit, everyday }: CategoryBudget, past = false): string | null {
  if (!limit) return null;
  const { left, status } = limit;
  if (left < 0) {
    return past || status === 'over' ? `Limit przekroczony o ${short(-left)}.` : `Zaplanowane wydatki przekroczą limit o ${short(-left)}.`;
  }
  if (left === 0) return 'Limit wykorzystany co do grosza.';
  if (past) return `Udało się, zostało ${short(left)}.`;
  if (status === 'tight') return `Zostało ${short(left)}, a zwykle wydajecie jeszcze ${short(everyday)}.`;
  return `Zostało ${short(left)}.${everyday > 0 ? ` Prognoza: jeszcze ${short(everyday)}.` : ''}`;
}

const isBroken = (item: CategoryBudget) => item.limit !== null && item.limit.left < 0;

function summary(budgets: CategoryBudget[], editable: boolean): string {
  const limited = budgets.filter((item) => item.limit).length;
  if (limited === 0) return editable ? 'Ustal limity, a Grosik ostrzeże, zanim pieniądze się rozejdą.' : 'W tym miesiącu nie było limitów.';
  const broken = budgets.filter(isBroken).length;
  const watched = `Grosik ${editable ? 'pilnuje' : 'pilnował'} ${plural(limited, 'limitu', 'limitów', 'limitów')}`;
  return broken === 0 ? `${watched}. Wszystkie całe.` : `${watched}. Poza limitem: ${broken}.`;
}

export function Categories({ budgets, past, onEdit }: { budgets: CategoryBudget[]; past: boolean; onEdit(): void }) {
  const limited = budgets.some((item) => item.limit);
  const largest = Math.max(1, ...budgets.map((item) => item.paid + item.planned));
  return (
    <section className="card" aria-label="Na co idzie">
      <div className="card-head">
        <div>
          <h2 className="serif">Na co idzie</h2>
          <div className="small muted">{summary(budgets, !past)}</div>
        </div>
        {!past && (
          <button type="button" className={limited ? 'button quiet' : 'button'} onClick={onEdit}>
            {limited ? 'Zmień limity' : 'Ustaw limity'}
          </button>
        )}
      </div>
      <div className="categories">
        {budgets.map((item) => {
          const { category, paid, planned, limit } = item;
          const total = paid + planned;
          const full = limit ? Math.max(limit.amount, total) : largest;
          const width = (part: number) => ({ width: `${(part / full) * 100}%` });
          return (
            <div key={category} data-testid={`category-${category}`}>
              <div className="row between" style={{ gap: '0 12px', marginBottom: 5 }}>
                <span className="strong">{CATEGORY_NAMES[category]}</span>
                <span className="nowrap">
                  {zl(total)}
                  {limit && <span className="muted"> z {zl(limit.amount)}</span>}
                </span>
              </div>
              {(limit || !limited) && (
                <div className="meter split-meter">
                  {paid > 0 && <div style={width(paid)} />}
                  {planned > 0 && <div className="planned" style={width(planned)} />}
                  {limit && total > limit.amount && <span className="limit-mark" style={{ left: `${(limit.amount / full) * 100}%` }} />}
                </div>
              )}
              {limited && !limit && <div className="tiny muted">Bez limitu.</div>}
              {limit && <div className={isBroken(item) ? 'tiny missing strong' : limit.status === 'tight' ? 'tiny strong' : 'tiny muted'}>{limitNote(item, past)}</div>}
            </div>
          );
        })}
      </div>
      {budgets.length === 0 && <p className="empty">W tym miesiącu nie ma jeszcze wydatków.</p>}
    </section>
  );
}
