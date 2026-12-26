import { useMemo, useState } from "react";
import { ListFilter } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useQueryState } from "../hooks/useQueryState";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { Button } from "../components/Button";
import { SearchInput } from "../components/SearchInput";
import { ToggleChip } from "../components/ui/FilterChip";
import { Sheet } from "../components/ui/Sheet";
import { NoResults } from "../components/discover/NoResults";
import { ResearchEvidenceItem } from "../components/research/ResearchEvidenceItem";
import { DOMAIN_LABEL, useResearch } from "../data/research";
import type { ResearchIndex, ResearchItem } from "../types/research";

/** Items per "Show more" step (the `pages` URL parameter counts steps). */
const PAGE = 20;

/** AP-09 research and sports explorer: research groups, thesis routes, industry relationships, opportunities and
 * sports evidence, linked to their catalogue programmes. Grouped by kind of evidence, never scored. AP-09.1D: the same
 * explorer language as Programmes (search first, filters with counts against the other filters, one list panel with
 * hairline rows); the coverage figures sit in one quiet strip. */
export function ResearchExplorer() {
  const state = useExplorerData();
  const qs = useQueryState();
  const index = useResearch<ResearchIndex>("research/research-index.json");
  const query = qs.text("q").trim().toLowerCase();
  const kinds = qs.list("kind");
  const access = qs.flag("access");
  const programmeNames = useMemo(
    () => new Map(state.status === "ready" ? state.data.programmes.map((p) => [p.id, `${p.name} · ${p.institution}`]) : []),
    [state],
  );
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [filtersOpen, setFiltersOpen] = useState(false);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const coverage = state.data.researchCoverage;

  const items: ResearchItem[] = index.status === "ready" ? index.data.items : [];
  const listSettled = index.status === "ready" || index.status === "error";
  const kindLabels = index.status === "ready" ? index.data.kindLabels : {};
  const matchesAccess = (i: ResearchItem) => !access || (!!i.access && i.access !== "not-confirmed");
  const matchesQuery = (i: ResearchItem) =>
    !query || [i.name, i.text, ...(i.programmeIds ?? []).map((id) => programmeNames.get(id) ?? "")].some((f) => (f ?? "").toLowerCase().includes(query));
  const matchesKind = (i: ResearchItem) => !kinds.length || (!!i.kind && kinds.includes(i.kind));
  // Every kind that exists stays listed; its count follows the other filters (search, access), so zero is visible.
  const allKinds = [...new Set(items.map((i) => i.kind).filter((k): k is string => !!k))];
  const kindCounts = new Map<string, number>(allKinds.map((k) => [k, 0]));
  items.forEach((i) => i.kind && matchesAccess(i) && matchesQuery(i) && kindCounts.set(i.kind, (kindCounts.get(i.kind) ?? 0) + 1));
  const accessCount = items.filter((i) => matchesKind(i) && matchesQuery(i) && !!i.access && i.access !== "not-confirmed").length;
  const filtered = items.filter((i) => matchesKind(i) && matchesAccess(i) && matchesQuery(i));
  // a changed filter starts the list from its first step again
  const toggleKind = (k: string) => qs.update({ kind: kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k], pages: null });
  const activeFilters = kinds.length + (access ? 1 : 0);
  const clearAll = () => qs.update({ kind: null, access: null, q: null, pages: null });
  const steps = Math.max(1, Number(qs.text("pages")) || 1);
  const shown = filtered.slice(0, PAGE * steps);
  // the empty state names the filter that removed the most items
  const withoutKinds = items.filter((i) => matchesAccess(i) && matchesQuery(i)).length;
  const withoutAccess = items.filter((i) => matchesKind(i) && matchesQuery(i)).length;
  const withoutQuery = items.filter((i) => matchesKind(i) && matchesAccess(i)).length;
  const candidates = [
    kinds.length ? { label: "Kind of evidence", count: withoutKinds, remove: () => qs.update({ kind: null, pages: null }) } : null,
    access ? { label: "Student access stated by the source", count: withoutAccess, remove: () => qs.update({ access: null, pages: null }) } : null,
    query ? { label: `Search “${qs.text("q").trim()}”`, count: withoutQuery, remove: () => qs.update({ q: null, pages: null }) } : null,
  ].filter((c): c is { label: string; count: number; remove: () => void } => !!c && c.count > 0);
  const suggestion = candidates.sort((a, b) => b.count - a.count)[0] ?? null;

  const accessChip = (
    <ToggleChip pressed={access} onChange={(v) => qs.update({ access: v ? "1" : null, pages: null })}>
      Student access stated by the source <span className="num ap-muted-line">{accessCount}</span>
    </ToggleChip>
  );
  const kindGroup = (
    <div className="ap-dx-kinds" role="group" aria-label="Kind of evidence">
      {allKinds.map((k) => {
        const n = kindCounts.get(k) ?? 0;
        return (
          <span key={k} className="ap-dx-kinds__item" data-empty={n === 0 && !kinds.includes(k) ? "true" : undefined}>
            <ToggleChip pressed={kinds.includes(k)} onChange={() => toggleKind(k)}>
              {kindLabels[k] ?? k} <span className="num ap-muted-line">{n}</span>
            </ToggleChip>
          </span>
        );
      })}
    </div>
  );

  return (
    <div className="ap-page ap-dx-page">
      <div className="ap-page__header ap-dx-header">
        <h1 className="ap-page__title">Research and sports evidence</h1>
        <p className="ap-page__lede">
          Research groups, thesis and project routes, university-industry relationships and sports evidence, each linked to the programmes it concerns, with its
          source and check date.
        </p>
      </div>

      <section className="ap-dx__results" aria-label="Evidence items">
        <div className="ap-dx-ctools">
          <SearchInput
            id="research-search"
            value={qs.text("q")}
            onChange={(v) => qs.update({ q: v || null, pages: null })}
            label="Search evidence"
            placeholder="Search groups, topics or programmes"
          />
          {isMobile ? (
            <Button className="ap-rindex__filters-button" icon={<ListFilter size={16} />} aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}>
              Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
            </Button>
          ) : (
            <div className="ap-dx-ctools__filters">{accessChip}</div>
          )}
        </div>
        {!isMobile && kindGroup}

        {index.status === "loading" || index.status === "idle" ? (
          <LoadingState label="Loading the research index…" cards={2} />
        ) : index.status === "error" ? (
          <ErrorState title="The research index could not be loaded" message={index.message} onRetry={index.retry} />
        ) : filtered.length === 0 ? (
          <NoResults
            title="No evidence item matches these filters"
            noun="items"
            suggestion={suggestion ? { label: suggestion.label, count: suggestion.count } : null}
            onRemoveSuggestion={suggestion?.remove}
            onClearAll={activeFilters > 0 || query ? clearAll : undefined}
            clearLabel="Clear search and filters"
            message={suggestion ? undefined : "Remove a kind of evidence or the access filter, or shorten the search. Filters of different kinds must all match."}
          />
        ) : (
          <>
            <div className="ap-dx-bar">
              <p className="ap-dx-bar__count num" role="status" aria-live="polite">
                {filtered.length} of {items.length} items
              </p>
              {(activeFilters > 0 || query) && (
                <button type="button" className="ap-linkbtn" onClick={clearAll}>
                  Clear all
                </button>
              )}
            </div>
            <ul className="ap-revidence-list ap-dx-list ap-dx-evlist" role="list">
              {shown.map((i) => (
                <ResearchEvidenceItem key={i.id ?? i.name} item={i} kindLabel={i.kindLabel ?? kindLabels[i.kind ?? ""] ?? i.kind} programmeNames={programmeNames} />
              ))}
            </ul>
            {filtered.length > shown.length && (
              <div className="ap-more-results">
                <p className="ap-muted-line num">
                  Showing {shown.length} of {filtered.length}
                </p>
                <Button onClick={() => qs.update({ pages: String(steps + 1) })}>Show {Math.min(PAGE, filtered.length - shown.length)} more</Button>
              </div>
            )}
          </>
        )}
        {/* AP-09.1D: content below the list waits for the index, so it is never painted early and then pushed down
            (a 0.2 layout shift under load in the performance suite). */}
        {listSettled && (
        <p className="ap-dx-note">
          Evidence of a research group, a past thesis or a partnership is context only. It does not guarantee supervision, a thesis topic, data access, a placement,
          a job or funding, and nothing here is ranked.
        </p>
        )}
      </section>

      {coverage && listSettled && (
        <section className="ap-dx-section" aria-labelledby="rcov-title">
          <h2 id="rcov-title" className="ap-dx-section__title">
            Research coverage
          </h2>
          <dl className="ap-dx-figures" aria-label="What the research figures count">
            <div>
              <dt>Programmes with research detail</dt>
              <dd className="ap-dx-figures__value num">
                {coverage.programmesWithResearch} <span className="ap-dx-figures__of">of {state.data.programmes.length}</span>
              </dd>
            </div>
            <div>
              <dt>Schemes with research detail</dt>
              <dd className="ap-dx-figures__value num">{coverage.scholarshipsWithResearch}</dd>
            </div>
            <div>
              <dt>Countries researched</dt>
              <dd className="ap-dx-figures__value num">{coverage.countriesWithResearch}</dd>
            </div>
            <div>
              <dt>Evidence items</dt>
              <dd className="ap-dx-figures__value num">{coverage.researchItems}</dd>
            </div>
          </dl>
          <details className="ap-dx-all">
            <summary className="ap-dx-all__summary">Programmes by research area</summary>
            <ul role="list" className="ap-dx-rows">
              {Object.entries(coverage.programmesByDomain).map(([d, n]) => (
                <li key={d} className="ap-dx-rows__item">
                  <span>{DOMAIN_LABEL[d] ?? d}</span>
                  <span className="num">{n}</span>
                </li>
              ))}
            </ul>
          </details>
          <p className="ap-dx-note">Coverage counts what was researched, not what is required or available. A programme without research detail is a gap, not a negative.</p>
        </section>
      )}

      {isMobile && (
        <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" subtitle="Filters of different kinds must all match." placement="bottom">
          <div className="ap-rindex__sheet">
            <div className="ap-rindex__filters">{accessChip}</div>
            {kindGroup}
            <div className="ap-rindex__sheet-actions">
              {activeFilters > 0 && <Button onClick={() => qs.update({ kind: null, access: null, pages: null })}>Clear filters</Button>}
              <Button variant="primary" onClick={() => setFiltersOpen(false)}>
                Show {filtered.length} {filtered.length === 1 ? "item" : "items"}
              </Button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
