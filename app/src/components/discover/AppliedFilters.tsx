import type { ReactNode } from "react";
import { RemovableChip } from "../ui/FilterChip";

export interface AppliedChip {
  key: string;
  /** Plain words for the remove button's accessible name ("Remove filter: Italy"). */
  label: string;
  remove: () => void;
  /** Optional visual (flag, icon); falls back to the label. */
  visual?: ReactNode;
}

/** Applied filters as removable chips above the results, with one "Clear all". */
export function AppliedFilters({ chips, onClearAll }: { chips: AppliedChip[]; onClearAll: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="ap-dx-applied" role="group" aria-label="Applied filters">
      {chips.map((c) => (
        <RemovableChip key={c.key} label={c.label} onRemove={c.remove}>
          {c.visual ?? c.label}
        </RemovableChip>
      ))}
      <button type="button" className="ap-linkbtn ap-dx-applied__clear" onClick={onClearAll}>
        Clear all
      </button>
    </div>
  );
}
