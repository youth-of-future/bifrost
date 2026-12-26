import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { FacetOption } from "../../data/discoverView";

interface FacetGroupProps {
  legend: string;
  options: FacetOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  /** Show at most this many options until "Show all" is pressed. Selected options always stay visible. */
  limit?: number;
  /** Custom visual for an option (for example a flag and the country name). The label stays the accessible name. */
  renderLabel?: (option: FacetOption) => ReactNode;
  /** One quiet line under the options, for the facet's semantics. */
  note?: ReactNode;
  noun?: string;
}

/** A visible facet: a group of checkboxes with faceted counts. Options that would give no result stay listed but
 * dimmed (the applicant can still see what exists, and can still select them). Options within one facet combine
 * with "any of"; the caller ANDs facets together. */
export function FacetGroup({ legend, options, selected, onChange, limit, renderLabel, note, noun = "results" }: FacetGroupProps) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const capped = limit !== undefined && options.length > limit + 1 && !expanded;
  const visible = capped ? options.filter((o, i) => i < limit || selected.includes(o.value)) : options;
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <fieldset className="ap-dx-facet">
      <legend className="ap-dx-facet__legend">{legend}</legend>
      {selected.length > 0 && (
        <button type="button" className="ap-dx-facet__clear" onClick={() => onChange([])}>
          Clear{" "}<span className="visually-hidden">{legend}</span>
        </button>
      )}
      <ul role="list" className="ap-dx-facet__list" id={`${id}-list`}>
        {visible.map((o) => {
          const on = selected.includes(o.value);
          return (
            <li key={o.value}>
              <label className="ap-dx-option" data-empty={o.count === 0 && !on ? "true" : undefined} title={o.hint}>
                <input
                  type="checkbox"
                  className="ap-dx-option__input"
                  checked={on}
                  aria-label={`${o.label} (${o.count} ${noun})`}
                  onChange={() => toggle(o.value)}
                />
                <span className="ap-dx-option__box" aria-hidden="true">
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="ap-dx-option__label">{renderLabel ? renderLabel(o) : o.label}</span>
                <span className="ap-dx-option__count num" aria-hidden="true">
                  {o.count}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {limit !== undefined && options.length > limit + 1 && (
        <button type="button" className="ap-dx-facet__more" aria-expanded={expanded} aria-controls={`${id}-list`} onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Show fewer" : `Show all ${options.length}`}
        </button>
      )}
      {note && <p className="ap-dx-facet__note">{note}</p>}
    </fieldset>
  );
}
