import { Link } from "react-router-dom";
import { GitCompareArrows, X } from "lucide-react";

export const MAX_COMPARE = 4;

/** A per-result "Compare" toggle. The selection lives only in the URL (?compare=PRG-1,PRG-2) and opens the existing
 * Compare page (#/compare?ids=...); nothing is stored and nothing is added to the shortlist. */
export function CompareToggle({ name, on, full, onToggle }: { name: string; on: boolean; full: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="ap-btn ap-btn--ghost ap-btn--sm ap-dx-compare"
      aria-pressed={on}
      data-on={on ? "true" : undefined}
      disabled={!on && full}
      title={!on && full ? `Compare holds up to ${MAX_COMPARE} programmes` : undefined}
      onClick={onToggle}
    >
      <span className="ap-btn__icon" aria-hidden="true">
        <GitCompareArrows size={16} />
      </span>
      Compare{" "}<span className="visually-hidden">{name}</span>
    </button>
  );
}

/** The compare tray: what is selected, a way to clear it, and the link into the Compare page. */
export function CompareTray({ ids, names, onClear }: { ids: string[]; names: Map<string, string>; onClear: () => void }) {
  if (ids.length === 0) return null;
  const list = ids.map((id) => names.get(id) ?? id);
  return (
    <div className="ap-dx-tray" role="region" aria-label="Compare selection">
      <p className="ap-dx-tray__text">
        <span className="num">{ids.length}</span> of {MAX_COMPARE} selected to compare<span className="ap-dx-tray__names">: {list.join("; ")}</span>
      </p>
      <button type="button" className="ap-dx-tray__clear" onClick={onClear}>
        <X size={14} aria-hidden="true" />
        Clear{" "}<span className="visually-hidden">compare selection</span>
      </button>
      {ids.length >= 2 ? (
        <Link className="ap-btn ap-btn--primary ap-btn--sm" to={`/compare?ids=${ids.map(encodeURIComponent).join(",")}`}>
          Compare {ids.length} programmes
        </Link>
      ) : (
        <span className="ap-dx-tray__hint">Select one more to compare</span>
      )}
    </div>
  );
}
