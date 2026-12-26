import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { SearchInput } from "../components/SearchInput";
import { Button } from "../components/Button";
import { DeadlineDisplay } from "../components/DeadlineDisplay";
import { MultiSelect } from "../components/ui/MultiSelect";
import type { MultiSelectOption } from "../components/ui/MultiSelect";
import { CountryFlag } from "../components/ui/CountryFlag";
import { ShortlistButton } from "../components/planner/ShortlistButton";
import { FacetGroup } from "../components/discover/FacetGroup";
import { AppliedFilters } from "../components/discover/AppliedFilters";
import type { AppliedChip } from "../components/discover/AppliedFilters";
import { NoResults } from "../components/discover/NoResults";
import { ResultsBar } from "../components/discover/ResultsBar";
import { FilterSheet } from "../components/discover/FilterSheet";
import { useElementWidth } from "../components/discover/useElementWidth";
import { applyFilters, facetCounts } from "../data/filtering";
import type { Predicate, Selection } from "../data/filtering";
import { isoToday } from "../data/catalogue";
import { asDisplayDeadline, buildDeadlineIndex, sortByName, sortBySoonest } from "../data/deadlineSort";
import { DISPLAY_PREFERENCE_KEYS, useDisplayPreference } from "../hooks/useDisplayPreference";
import { countrySortKey } from "../data/countries";
import { explorerLayout, facetOptions, mostRestrictiveFilter } from "../data/discoverView";
import type { FilterAtom } from "../data/discoverView";
import {
  NOT_CAPTURED,
  RESEARCH_STATUS_LABEL,
  ROUTE_LABEL,
  SCHOLARSHIP_CATEGORY_LABEL,
  SCH_COVERAGE_LABEL,
  SCH_DEADLINE_LABEL,
  scholarshipFacets,
} from "../data/insights";
import type { CatalogueScholarship } from "../types/explorer";

const PAGE_SIZE = 30;
type Sort = "deadline" | "name";
const SORTS = ["deadline", "name"] as const;
const SORT_LABEL: Record<Sort, string> = { deadline: "Next scholarship deadline, soonest", name: "Name, A to Z" };
const KEYS = ["country", "coverage", "category", "route", "deadline", "research", "linked"] as const;
/** Facets shown as checkbox groups; the rest sit under "All filters". */
const PRIMARY = ["coverage", "route", "deadline"] as const;
const SECONDARY = ["category", "research", "linked"] as const;

const LINKED_LABEL: Record<string, string> = { linked: "Linked to a catalogued programme", unlinked: "Not linked to a catalogued programme" };
const LABELS: Record<string, Record<string, string>> = {
  coverage: SCH_COVERAGE_LABEL,
  category: SCHOLARSHIP_CATEGORY_LABEL,
  route: ROUTE_LABEL,
  deadline: SCH_DEADLINE_LABEL,
  research: RESEARCH_STATUS_LABEL,
  linked: LINKED_LABEL,
};
const ORDER: Record<string, string[]> = {
  coverage: Object.keys(SCH_COVERAGE_LABEL),
  category: Object.keys(SCHOLARSHIP_CATEGORY_LABEL),
  route: Object.keys(ROUTE_LABEL),
  deadline: ["upcoming", "passed", NOT_CAPTURED],
  research: Object.keys(RESEARCH_STATUS_LABEL),
  linked: ["linked", "unlinked"],
};
const TITLES: Record<string, string> = {
  coverage: "Coverage",
  category: "Funding category",
  route: "Application method",
  deadline: "Deadline",
  research: "Verification",
  linked: "Programme link",
  country: "Country",
};

/** Scholarship schemes as independent records: each scheme appears once, however many programmes it links to
 * (shared schemes are never duplicated per programme). Unlinked schemes are included and labelled. */
export function ExploreScholarships() {
  const state = useExplorerData();
  const qs = useQueryState();
  const today = isoToday();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [widthRef, width] = useElementWidth<HTMLDivElement>();
  const layout = explorerLayout(width);
  const query = qs.text("q");
  const paramString = qs.params.toString();
  const selection: Selection = useMemo(() => {
    const p = new URLSearchParams(paramString);
    return Object.fromEntries(KEYS.map((k) => [k, p.getAll(k)]));
  }, [paramString]);
  const [paging, setPaging] = useState({ signature: paramString, limit: PAGE_SIZE });
  const limit = paging.signature === paramString ? paging.limit : PAGE_SIZE;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useDisplayPreference<Sort>(qs, "sort", DISPLAY_PREFERENCE_KEYS.scholarshipSort, SORTS, "deadline");

  const derived = useMemo(() => {
    if (state.status !== "ready") return null;
    const data = state.data;
    const facets = scholarshipFacets(data, today);
    // Scheme deadlines are the scheme's own scholarship-application dates; nominations, results and document dates
    // are separate obligations shown on the scheme's profile.
    const nextDeadline = buildDeadlineIndex(data, today).scholarshipApplication;
    return { all: data.scholarships ?? [], facets, nextDeadline };
  }, [state, today]);

  const namedPredicates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const named: Record<string, Predicate<CatalogueScholarship>> = {};
    if (q) named.q = (s) => [s.name, s.provider, s.country].some((f) => (f ?? "").toLowerCase().includes(q));
    return named;
  }, [query]);
  const predicates = useMemo(() => Object.values(namedPredicates), [namedPredicates]);

  const filtered = useMemo(() => {
    if (!derived) return [];
    const list = applyFilters(derived.all, derived.facets, selection, predicates);
    return sort === "name" ? sortByName(list) : sortBySoonest(list, (s) => derived.nextDeadline.get(s.id));
  }, [derived, selection, predicates, sort]);

  const countryOrder = useMemo(() => {
    if (!derived) return [];
    const total = new Map<string, number>();
    derived.all.forEach((s) => s.country && total.set(s.country, (total.get(s.country) ?? 0) + 1));
    return [...total.keys()].sort((a, b) => (total.get(b) ?? 0) - (total.get(a) ?? 0) || countrySortKey(a).localeCompare(countrySortKey(b)));
  }, [derived]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  const { all, facets, nextDeadline } = derived!;
  const coverageFacet = facets.find((f) => f.key === "coverage")!;

  const counts = (key: string) => facetCounts(all, facets, selection, key, predicates);
  const msOptions = (key: string): MultiSelectOption[] => {
    const c = counts(key);
    return ORDER[key].map((v) => ({ value: v, label: LABELS[key][v] ?? v, count: c.get(v) ?? 0 }));
  };
  const filterCount = KEYS.reduce((n, k) => n + (selection[k]?.length ?? 0), 0);
  const activeCount = filterCount + (query.trim() ? 1 : 0);
  const secondaryCount = SECONDARY.reduce((n, k) => n + (selection[k]?.length ?? 0), 0);
  const shown = filtered.slice(0, limit);
  const showRail = layout !== "narrow" && !isPhone;
  const clearAll = () => qs.update(Object.fromEntries([...KEYS, "q"].map((k) => [k, null])));
  const labelOf = (k: string, v: string) => (k === "country" ? v : (LABELS[k]?.[v] ?? v));

  const chips: (AppliedChip & { atom: FilterAtom })[] = [
    ...(query.trim() ? [{ key: "q", label: `Search: “${query.trim()}”`, remove: () => qs.update({ q: null }), atom: { id: "q", label: `Search “${query.trim()}”`, predicate: "q" } }] : []),
    ...(["country", ...PRIMARY, ...SECONDARY] as string[]).flatMap((k) =>
      (selection[k] ?? []).map((v) => ({
        key: `${k}-${v}`,
        label: k === "country" ? v : `${TITLES[k]}: ${labelOf(k, v)}`,
        remove: () => qs.update({ [k]: (selection[k] ?? []).filter((x) => x !== v) }),
        visual: k === "country" ? <CountryFlag label={v} /> : undefined,
        atom: { id: `${k}-${v}`, label: k === "country" ? v : `${TITLES[k]}: ${labelOf(k, v)}`, facet: k, value: v },
      })),
    ),
  ];
  const suggestion = filtered.length === 0 ? mostRestrictiveFilter(all, facets, selection, namedPredicates, chips.map((c) => c.atom)) : null;
  const countryCounts = counts("country");

  const facetPanel = (
    <div className="ap-dx-facets">
      <FacetGroup
        legend={TITLES.coverage}
        options={facetOptions(ORDER.coverage, LABELS.coverage, counts("coverage"))}
        selected={selection.coverage}
        onChange={(v) => qs.update({ coverage: v })}
        noun="schemes"
        note={selection.coverage.length ? "Coverage comes from the scheme's links to catalogued programmes. A scheme is not an award." : undefined}
      />
      <FacetGroup
        legend={TITLES.country}
        options={countryOrder.map((c) => ({ value: c, label: c, count: countryCounts.get(c) ?? 0 }))}
        selected={selection.country}
        onChange={(v) => qs.update({ country: v })}
        noun="schemes"
        limit={8}
        renderLabel={(o) => <CountryFlag label={o.value} />}
      />
      <FacetGroup legend={TITLES.route} options={facetOptions(ORDER.route, LABELS.route, counts("route"))} selected={selection.route} onChange={(v) => qs.update({ route: v })} noun="schemes" />
      <FacetGroup
        legend={TITLES.deadline}
        options={facetOptions(ORDER.deadline, LABELS.deadline, counts("deadline"))}
        selected={selection.deadline}
        onChange={(v) => qs.update({ deadline: v })}
        noun="schemes"
        note="Published scholarship-application dates only."
      />
      <details className="ap-dx-all" open={secondaryCount > 0 ? true : undefined}>
        <summary className="ap-dx-all__summary">
          All filters
          {secondaryCount > 0 && <span className="ap-dx-bar__badge num">{secondaryCount}</span>}
        </summary>
        <div className="ap-dx-all__group">
          <div className="ap-dx-all__grid">
            {SECONDARY.map((k) => (
              <MultiSelect key={k} label={TITLES[k]} options={msOptions(k)} selected={selection[k]} onChange={(v) => qs.update({ [k]: v })} searchable={false} panelWidth={340} />
            ))}
          </div>
        </div>
      </details>
    </div>
  );

  return (
    <div className="ap-page ap-dx-page">
      <div className="ap-page__header ap-dx-header">
        <h1 className="ap-page__title">Explore scholarships</h1>
        <p className="ap-page__lede num">{all.length} catalogued funding schemes. A scheme is not an award, and a listed scheme is not necessarily open this year.</p>
      </div>

      <div ref={widthRef} className="ap-dx" data-layout={layout} data-rail={showRail ? "true" : undefined}>
        <div className="ap-dx__search">
          <SearchInput value={query} onChange={(v) => qs.update({ q: v })} id="scholarship-search" label="Search scholarships" placeholder="Search by scheme, provider or country" />
        </div>
        {showRail && (
          <aside className="ap-dx__rail" aria-label="Filters">
            {facetPanel}
          </aside>
        )}
        <section className="ap-dx__results" aria-label="Results">
          <ResultsBar
            count={filtered.length === all.length ? `${all.length} schemes` : `${filtered.length} of ${all.length} schemes`}
            sort={{ value: sort, options: SORTS.map((v) => ({ value: v, label: SORT_LABEL[v] })), onChange: (v) => setSort(v === "name" ? "name" : "deadline") }}
            filters={showRail ? undefined : { activeCount: filterCount, open: filtersOpen, onOpen: () => setFiltersOpen(true) }}
          />
          <AppliedFilters chips={chips} onClearAll={clearAll} />

          {filtered.length === 0 ? (
            <NoResults
              title="No schemes match these filters"
              noun="schemes"
              suggestion={suggestion ? { label: suggestion.atom.label, count: suggestion.count } : null}
              onRemoveSuggestion={suggestion ? chips.find((c) => c.atom.id === suggestion.atom.id)?.remove : undefined}
              onClearAll={activeCount > 0 ? clearAll : undefined}
            />
          ) : (
            <ul role="list" className="ap-dx-list ap-dx-schlist" aria-label={`Scholarship schemes, ${shown.length} of ${filtered.length} shown`}>
              {shown.map((s) => {
                const next = nextDeadline.get(s.id);
                const cov = coverageFacet.values(s);
                const unlinked = cov.length === 1 && cov[0] === "no-linked-programme";
                return (
                  <li key={s.id} className="ap-dx-list__item">
                    <article className="ap-dx-result">
                      <div className="ap-dx-result__main">
                        <h2 className="ap-dx-result__name">
                          <Link to={`/scholarships/${s.id}`} className="ap-dx-result__link" title={s.name}>
                            {s.name}
                          </Link>
                        </h2>
                        <p className="ap-dx-result__inst">{s.provider || "Provider not recorded"}</p>
                        <div className="ap-dx-result__meta">
                          {s.country ? <CountryFlag label={s.country} /> : <span className="ap-muted-line">Country not recorded</span>}
                          <span className="ap-muted-line">{SCHOLARSHIP_CATEGORY_LABEL[s.fundingCategory] ?? s.fundingCategory}</span>
                        </div>
                      </div>
                      <dl className="ap-dx-result__facts">
                        <div className="ap-dx-fact">
                          <dt>Coverage</dt>
                          <dd data-unknown={unlinked ? "none" : cov.length === 1 && cov[0] === "unknown" ? "true" : undefined}>
                            {SCH_COVERAGE_LABEL[cov[0]] ?? cov[0]}
                            {cov.length > 1 && <span className="ap-dx-fact__more num"> +{cov.length - 1} other</span>}
                          </dd>
                        </div>
                        <div className="ap-dx-fact">
                          <dt>Next scholarship deadline</dt>
                          <dd>
                            <DeadlineDisplay variant="cell" deadline={asDisplayDeadline(next)} today={today} showPurpose={false} />
                          </dd>
                        </div>
                        <div className="ap-dx-fact">
                          <dt>Programmes</dt>
                          <dd className="num" data-unknown={s.programmeIds.length ? undefined : "none"}>
                            {s.programmeIds.length ? `${s.programmeIds.length} linked` : "None linked"}
                          </dd>
                        </div>
                      </dl>
                      <div className="ap-dx-result__actions">
                        <ShortlistButton id={s.id} kind="scholarship" label={s.name} />
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
          {filtered.length > shown.length && (
            <div className="ap-more-results">
              <p className="ap-muted-line num">
                Showing {shown.length} of {filtered.length}
              </p>
              <Button onClick={() => setPaging({ signature: paramString, limit: limit + PAGE_SIZE })}>Show {Math.min(PAGE_SIZE, filtered.length - shown.length)} more</Button>
            </div>
          )}
        </section>
      </div>

      {!showRail && (
        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          placement={isPhone ? "bottom" : "side"}
          resultLabel={`Show ${filtered.length} ${filtered.length === 1 ? "scheme" : "schemes"}`}
          activeCount={filterCount}
          onClearAll={() => qs.update(Object.fromEntries(KEYS.map((k) => [k, null])))}
        >
          {filtersOpen && facetPanel}
        </FilterSheet>
      )}
    </div>
  );
}
