import type { ReactNode } from "react";
import { ChevronDown, ListFilter } from "lucide-react";

interface SortOption {
  value: string;
  label: string;
}

interface ResultsBarProps {
  /** "3 of 444 programmes": the live result count, announced politely. */
  count: string;
  sort?: { value: string; options: SortOption[]; onChange: (v: string) => void };
  /** Shown when the facets are not on screen (narrow layouts, or while a preview takes the rail's place). */
  filters?: { activeCount: number; open: boolean; onOpen: () => void; controls?: string };
  children?: ReactNode;
}

/** The bar above the results: count, then the view controls (sort, view, density) on the right. */
export function ResultsBar({ count, sort, filters, children }: ResultsBarProps) {
  return (
    <div className="ap-dx-bar">
      {filters && (
        <button
          type="button"
          className="ap-btn ap-btn--secondary ap-btn--sm ap-dx-bar__filters"
          aria-haspopup="dialog"
          aria-expanded={filters.open}
          aria-controls={filters.controls}
          onClick={filters.onOpen}
        >
          <span className="ap-btn__icon" aria-hidden="true">
            <ListFilter size={16} />
          </span>
          Filters
          {filters.activeCount > 0 && <span className="ap-dx-bar__badge num">{filters.activeCount}</span>}
        </button>
      )}
      <p className="ap-dx-bar__count num" role="status" aria-live="polite">
        {count}
      </p>
      <div className="ap-dx-bar__controls">
        {sort && (
          <label className="ap-select-wrap ap-dx-bar__sort">
            <span className="ap-select-wrap__label">Sort</span>
            <select className="ap-select" value={sort.value} onChange={(e) => sort.onChange(e.target.value)}>
              {sort.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="ap-select-wrap__chevron" size={16} aria-hidden="true" />
          </label>
        )}
        {children}
      </div>
    </div>
  );
}
