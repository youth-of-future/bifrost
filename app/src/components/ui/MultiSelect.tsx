import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export interface MultiSelectOption {
  value: string;
  /** Text used for matching and as the option's accessible name. */
  label: string;
  /** Optional count shown at the end of the row (e.g. number of programmes). */
  count?: number;
  /** Optional one-line explanation shown under the label (also part of the accessible name). */
  description?: string;
}

interface MultiSelectProps {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  /** Custom visual for an option row (e.g. a flag + name). Falls back to the label. */
  renderOption?: (option: MultiSelectOption) => ReactNode;
  searchPlaceholder?: string;
  icon?: ReactNode;
  /** Panel width in px (default 320); always capped to the viewport. */
  panelWidth?: number;
  /** Hide the search box for short, fixed option lists. */
  searchable?: boolean;
}

/** Searchable multi-select: a button opens a popover with a filter box (combobox) driving a multi-select
 * listbox via aria-activedescendant. Enter toggles the active option; Escape closes and returns focus. */
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  renderOption,
  searchPlaceholder,
  icon,
  panelWidth = 320,
  searchable = true,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  // Horizontal offset from the trigger's left edge, clamped so the panel always stays inside the viewport and
  // never pushes the page sideways.
  const [offsetX, setOffsetX] = useState(0);
  // Fit the list to the space actually available, and open upwards when there is clearly more room above.
  const [placement, setPlacement] = useState<{ side: "bottom" | "top"; listMax: number }>({ side: "bottom", listMax: 320 });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const baseId = useId();
  const listId = `${baseId}-list`;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => `${o.label} ${o.description ?? ""}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    (inputRef.current ?? listRef.current)?.focus({ preventScroll: true });
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);

  function toggle(value: string) {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  function close(returnFocus = true) {
    setOpen(false);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Home" && e.ctrlKey) {
      setActive(0);
    } else if (e.key === "End" && e.ctrlKey) {
      setActive(visible.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const option = visible[active];
      if (option) toggle(option.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  }

  const count = selected.length;
  const activeId = visible[active] ? `${baseId}-opt-${active}` : undefined;

  return (
    <div className="ap-multiselect" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="ap-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-active={count > 0 ? "true" : undefined}
        onClick={() => {
          if (open) return close();
          const r = triggerRef.current?.getBoundingClientRect();
          const vw = document.documentElement.clientWidth;
          const vh = window.innerHeight || document.documentElement.clientHeight;
          if (r) {
            const width = Math.min(panelWidth, vw - 32);
            const left = Math.max(16, Math.min(r.left, vw - 16 - width));
            setOffsetX(Math.round(left - r.left));
          }
          if (r && vh) {
            const chrome = (searchable ? 52 : 0) + 52 + 16; // search row + footer + gap
            const bottomBar = window.matchMedia?.("(max-width: 767px)").matches ? 72 : 0; // mobile tab bar
            const below = vh - r.bottom - bottomBar - chrome;
            const above = r.top - 64 - chrome; // keep clear of the sticky header
            const side = below < 220 && above > below ? "top" : "bottom";
            setPlacement({ side, listMax: Math.max(144, Math.min(360, side === "bottom" ? below : above)) });
          }
          setOpen(true);
        }}
      >
        {icon && (
          <span className="ap-select-trigger__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span>{label}</span>
        {count > 0 && (
          <span className="ap-select-trigger__count num">
            <span className="visually-hidden">, </span>
            {count}
            {" "}<span className="visually-hidden">selected</span>
          </span>
        )}
        <ChevronDown className="ap-select-trigger__chevron" size={16} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="ap-popover ap-multiselect__panel"
          data-side={placement.side}
          style={{ left: `${offsetX}px`, "--ap-ms-width": `${panelWidth}px`, "--ap-ms-list-max": `${placement.listMax}px` } as CSSProperties}
        >
          {searchable && (
          <div className="ap-multiselect__search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label={`Filter ${label.toLowerCase()} options`}
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              placeholder={searchPlaceholder ?? `Search ${label.toLowerCase()}`}
              value={query}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
            />
          </div>
          )}
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable="true"
            aria-activedescendant={searchable ? undefined : activeId}
            tabIndex={searchable ? undefined : 0}
            onKeyDown={searchable ? undefined : onInputKeyDown}
            className="ap-multiselect__list"
          >
            {visible.length === 0 && (
              <li className="ap-multiselect__empty" role="presentation">
                No matches for "{query}"
              </li>
            )}
            {visible.map((o, i) => {
              const isSelected = selected.includes(o.value);
              return (
                <li
                  key={o.value}
                  id={`${baseId}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  data-active={i === active ? "true" : undefined}
                  className="ap-multiselect__option"
                  onPointerMove={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => toggle(o.value)}
                >
                  <span className="ap-checkbox" data-checked={isSelected ? "true" : undefined} aria-hidden="true">
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span className="ap-multiselect__label">
                    {renderOption ? renderOption(o) : o.label}
                    {o.description && <span className="ap-multiselect__desc">{o.description}</span>}
                  </span>
                  {o.count !== undefined && (
                    <span className="ap-multiselect__count num" data-zero={o.count === 0 ? "true" : undefined}>
                      {o.count}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="ap-multiselect__footer">
            <span className="ap-multiselect__summary num" aria-live="polite">
              {count === 0 ? "None selected" : `${count} selected`}
            </span>
            <button type="button" className="ap-linkbtn" disabled={count === 0} onClick={() => onChange([])}>
              Clear
            </button>
            <button type="button" className="ap-linkbtn" onClick={() => close()}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
