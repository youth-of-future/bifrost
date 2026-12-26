import { useId, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export interface TabSpec<T extends string> {
  value: T;
  label: string;
  /** Small trailing marker, e.g. "gap" or a count. */
  badge?: ReactNode;
}

/** WAI-ARIA tabs with automatic activation: arrow keys move between tabs, Home/End jump, only the selected tab
 * is in the tab order. The list scrolls horizontally on narrow screens instead of wrapping. */
export function Tabs<T extends string>({ label, tabs, value, onChange, children }: { label: string; tabs: TabSpec<T>[]; value: T; onChange: (v: T) => void; children: ReactNode }) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = tabs.findIndex((t) => t.value === value);
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onChange(tabs[n].value);
    refs.current[n]?.focus();
  }
  return (
    <div className="ap-tabs">
      <div className="ap-tabs__list" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button
            key={t.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${t.value}`}
            aria-selected={t.value === value}
            aria-controls={`${base}-panel`}
            tabIndex={t.value === value ? 0 : -1}
            className="ap-tabs__tab"
            onClick={() => onChange(t.value)}
          >
            {t.label}
            {t.badge}
          </button>
        ))}
      </div>
      <div className="ap-tabs__panel" role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${value}`} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}
