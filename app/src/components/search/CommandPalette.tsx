import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Award, Building2, CornerDownLeft, Earth, FileSearch, GraduationCap, LayoutGrid, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useExplorerData } from "../../hooks/useExplorerData";
import { ALL_NAV_ITEMS } from "../../layouts/navigation";
import { buildSearchIndex, searchEntries } from "./searchIndex";
import type { SearchEntry, SearchKind } from "./searchIndex";

const KIND: Record<SearchKind, { label: string; icon: LucideIcon }> = {
  page: { label: "Pages", icon: LayoutGrid },
  country: { label: "Countries", icon: Earth },
  programme: { label: "Programmes", icon: GraduationCap },
  scholarship: { label: "Scholarship schemes", icon: Award },
  institution: { label: "Institutions", icon: Building2 },
};
const ORDER: SearchKind[] = ["page", "country", "programme", "scholarship", "institution"];
const PER_GROUP = 6;

/** Global search (Ctrl+K or / from anywhere). A native modal <dialog> with the ARIA combobox pattern: the input
 * keeps focus, arrow keys move the active option, Enter opens it, Escape closes and focus returns to the trigger. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const state = useExplorerData();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  const index = useMemo(() => (open ? buildSearchIndex(state.status === "ready" ? state.data : null, ALL_NAV_ITEMS) : []), [state, open]);
  const groups = useMemo(() => {
    const found = query.trim() ? searchEntries(index, query, 200) : index.filter((e) => e.kind === "page");
    const shown = ORDER.map((kind) => {
      const all = found.filter((e) => e.kind === kind);
      return { kind, items: all.slice(0, query.trim() ? PER_GROUP : 20), total: all.length };
    }).filter((g) => g.items.length > 0);
    // each group's first option index in the flat list (for aria-activedescendant ids)
    return shown.map((g, gi) => ({ ...g, start: shown.slice(0, gi).reduce((sum, x) => sum + x.items.length, 0) }));
  }, [index, query]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      setQuery("");
      setActive(0);
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
      inputRef.current?.focus();
    } else if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(`${listId}-${active}`);
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
  }, [active, listId, open]);

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    onClose();
    navigate(entry.to);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a + 1) % flat.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0));
    } else if (e.key === "Home" && e.ctrlKey) {
      setActive(0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[active]);
    }
  }

  const loading = state.status === "loading";
  return (
    <dialog
      ref={ref}
      className="ap-palette"
      aria-label="Search Bifrost"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
      <div className="ap-palette__inner">
        <div className="ap-palette__field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            className="ap-palette__input"
            type="search"
            role="combobox"
            aria-expanded={flat.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? `${listId}-${active}` : undefined}
            aria-label="Search programmes, scholarships, countries, institutions and pages"
            placeholder="Search programmes, scholarships, countries…"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <kbd className="ap-kbd">Esc</kbd>
        </div>
        <div className="ap-palette__results">
          <ul id={listId} role="listbox" aria-label="Results" className="ap-palette__list">
            {groups.map((g) => {
              const Icon = KIND[g.kind].icon;
              return (
                <li key={g.kind} role="presentation">
                  <div className="ap-palette__group" role="presentation" aria-hidden="true">
                    {KIND[g.kind].label}
                    {g.total > g.items.length && <span> · {g.items.length} of {g.total}</span>}
                  </div>
                  <ul role="group" aria-label={KIND[g.kind].label} className="ap-palette__sublist">
                    {g.items.map((item, j) => {
                      const i = g.start + j;
                      return (
                        <li
                          key={`${item.kind}-${item.id}`}
                          id={`${listId}-${i}`}
                          role="option"
                          aria-selected={i === active}
                          className="ap-palette__option"
                          onMouseMove={() => i !== active && setActive(i)}
                          onClick={() => go(item)}
                        >
                          <Icon className="ap-palette__icon" size={16} aria-hidden="true" />
                          <span className="ap-palette__text">
                            <span className="ap-palette__title">{item.title}</span>
                            <span className="ap-palette__detail">{item.detail}</span>
                          </span>
                          {i === active && <CornerDownLeft className="ap-palette__enter" size={14} aria-hidden="true" />}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
          {query.trim() && flat.length === 0 && (
            <div className="ap-palette__empty" role="status">
              <FileSearch size={20} aria-hidden="true" />
              <p>
                {loading ? "The catalogue is still loading." : <>Nothing matches “{query.trim()}”. Try a shorter word, a city or a record id such as PRG-075.</>}
              </p>
            </div>
          )}
        </div>
        <div className="ap-palette__footer" aria-hidden="true">
          <span><kbd className="ap-kbd">↑</kbd><kbd className="ap-kbd">↓</kbd> move</span>
          <span><kbd className="ap-kbd">Enter</kbd> open</span>
          <span>Searches the public catalogue in this browser only</span>
        </div>
      </div>
      )}
      <p className="visually-hidden" role="status" aria-live="polite">
        {query.trim() ? `${flat.length} result${flat.length === 1 ? "" : "s"} shown` : ""}
      </p>
    </dialog>
  );
}
