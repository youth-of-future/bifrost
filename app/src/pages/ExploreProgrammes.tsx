import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { List, Rows3, TriangleExclamationPoint, University, Wallet } from "lucide-react";
import { useExplorerData } from "../hooks/useExplorerData";
import { useQueryState } from "../hooks/useQueryState";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { SearchInput } from "../components/SearchInput";
import { ProgrammeCard, ProgrammePlace } from "../components/ProgrammeCard";
import { ResearchDepth } from "../components/ResearchDepth";
import { DeadlineDisplay } from "../components/DeadlineDisplay";
import { Button } from "../components/Button";
import { MultiSelect } from "../components/ui/MultiSelect";
import type { MultiSelectOption } from "../components/ui/MultiSelect";
import { ToggleChip } from "../components/ui/FilterChip";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { CountryFlag } from "../components/ui/CountryFlag";
import { DataTable } from "../components/ui/DataTable";
import type { Column } from "../components/ui/DataTable";
import { Sheet } from "../components/ui/Sheet";
import { FacetGroup } from "../components/discover/FacetGroup";
import { AppliedFilters } from "../components/discover/AppliedFilters";
import type { AppliedChip } from "../components/discover/AppliedFilters";
import { NoResults } from "../components/discover/NoResults";
import { ResultsBar } from "../components/discover/ResultsBar";
import { FilterSheet } from "../components/discover/FilterSheet";
import { ProgrammePreview } from "../components/discover/ProgrammePreview";
import { CompareTray, MAX_COMPARE } from "../components/discover/CompareTray";
import { useElementWidth } from "../components/discover/useElementWidth";
import { hasFundingRoute, isoToday, nameSortKey } from "../data/catalogue";
import { asDisplayDeadline, buildDeadlineIndex, sortByName, sortBySoonest } from "../data/deadlineSort";
import { DISPLAY_PREFERENCE_KEYS, useDisplayPreference } from "../hooks/useDisplayPreference";
import { countrySortKey } from "../data/countries";
import { applyFilters, facetCounts } from "../data/filtering";
import type { Facet, Predicate, Selection } from "../data/filtering";
import {
  FUNDING_FILTER_LABEL,
  FUNDING_FILTER_ORDER,
  countryOptionLabel,
  isConsortiumLabel,
  isMultiCountry,
  programmeCountries,
  programmeFacets,
} from "../data/programmeFilters";
import type { FundingFilterKey } from "../data/programmeFilters";
import { coverageWords, englishSummary, explorerLayout, facetOptions, mostRestrictiveFilter, parseIdList, toggleId } from "../data/discoverView";
import type { FilterAtom } from "../data/discoverView";
import type { Programme } from "../types/explorer";
import type { AppShellContext } from "../layouts/AppShell";
import { ADVANCED_FACETS, FACET_GROUP_LABEL, advancedProgrammeFacets, englishCoverage } from "../data/insights";
import type { AdvancedFacetSpec, FacetGroup as AdvancedGroup } from "../data/insights";
import { sportsCoverage } from "../data/sports";
import { usePlannerIndex } from "../planner/usePlannerIndex";

const PAGE_SIZE = 24;
type View = "cards" | "table";
type Sort = "deadline" | "funding-deadline" | "name";
type Density = "comfortable" | "compact";
const SORTS = ["deadline", "funding-deadline", "name"] as const;
const VIEWS = ["cards", "table"] as const;
const SORT_LABEL: Record<Sort, string> = {
  deadline: "Next application deadline, soonest",
  "funding-deadline": "Next funding deadline, soonest",
  name: "Name, A to Z",
};

/** URL keys for the explorer's state (inside the hash: #/programmes?funding=full-cost&institution=...). All AP-09.1
 * keys keep their meaning; AP-09.1D adds preview, compare and density. */
const Q = {
  query: "q",
  country: "country",
  institution: "institution",
  funding: "funding",
  depth: "depth",
  funded: "funded",
  multi: "multi",
  sort: "sort",
  view: "view",
  preview: "preview",
  compare: "compare",
  density: "density",
} as const;
const ADV_KEYS = ADVANCED_FACETS.map((f) => f.key);
const FILTER_KEYS = [Q.query, Q.country, Q.institution, Q.funding, Q.depth, Q.funded, Q.multi, ...ADV_KEYS];
/** Advanced facets shown in the rail as checkbox groups; every other advanced facet sits under "All filters". */
const PRIMARY_ADV = ["deadline", "discipline", "english", "ielts"] as const;
const PREVIEW_PANE_ID = "dx-preview";

function isFundingKey(v: string): v is FundingFilterKey {
  return (FUNDING_FILTER_ORDER as readonly string[]).includes(v);
}

export function ExploreProgrammes() {
  const state = useExplorerData();
  const { privateOverlay } = useOutletContext<AppShellContext>();
  const qs = useQueryState();
  const today = isoToday();
  const uid = useId();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const [widthRef, width] = useElementWidth<HTMLDivElement>();
  const layout = explorerLayout(width);

  const query = qs.text(Q.query);
  const countries = qs.list(Q.country);
  const institutions = qs.list(Q.institution);
  const funding = qs.list(Q.funding).filter(isFundingKey);
  const inDepthOnly = qs.flag(Q.depth);
  const fundingOnly = qs.flag(Q.funded);
  const multiOnly = qs.flag(Q.multi);
  const previewId = qs.text(Q.preview) || null;
  const compareIds = parseIdList(qs.list(Q.compare)).slice(0, MAX_COMPARE);
  const density: Density = qs.text(Q.density) === "compact" ? "compact" : "comfortable";
  // Soonest upcoming application deadline is the default order; an explicit choice is remembered in this browser.
  const [sort, setSort] = useDisplayPreference<Sort>(qs, Q.sort, DISPLAY_PREFERENCE_KEYS.programmeSort, SORTS, "deadline");
  const [view, setView] = useDisplayPreference<View>(qs, Q.view, DISPLAY_PREFERENCE_KEYS.programmeView, VIEWS, "cards");

  // Pagination resets whenever the filter part of the URL changes (sort, view and preview keep the page size).
  const filterSignature = FILTER_KEYS.map((k) => `${k}=${qs.params.getAll(k).join("|")}`).join("&");
  const [paging, setPaging] = useState({ signature: filterSignature, limit: PAGE_SIZE });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const limit = paging.signature === filterSignature ? paging.limit : PAGE_SIZE;

  const index = usePlannerIndex();
  const personal = index?.personal ?? null;
  const facets = useMemo(
    () => (state.status === "ready" ? [...programmeFacets(state.data), ...advancedProgrammeFacets(today, personal)] : []),
    [state, today, personal],
  );
  const advSpecs = ADVANCED_FACETS.filter((f) => !f.personal || personal);
  // The selection is rebuilt from the query string, so it only changes identity when the URL does.
  const paramString = qs.params.toString();
  const selection: Selection = useMemo(() => {
    const p = new URLSearchParams(paramString);
    return {
      country: p.getAll(Q.country),
      institution: p.getAll(Q.institution),
      funding: p.getAll(Q.funding).filter(isFundingKey),
      ...Object.fromEntries(ADV_KEYS.map((k) => [k, p.getAll(k)])),
    };
  }, [paramString]);
  // Named predicates, so the empty state can tell which one removed the most results.
  const namedPredicates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const named: Record<string, Predicate<Programme>> = {};
    if (q) named.q = (p) => [p.name, p.institution, p.city ?? ""].some((field) => field.toLowerCase().includes(q));
    if (inDepthOnly) named.depth = (p) => p.verification.researchStatus === "assessed";
    if (fundingOnly) named.funded = hasFundingRoute;
    if (multiOnly) named.multi = isMultiCountry;
    return named;
  }, [query, inDepthOnly, fundingOnly, multiOnly]);
  const predicates = useMemo(() => Object.values(namedPredicates), [namedPredicates]);

  const programmes = state.status === "ready" ? state.data.programmes : null;
  const deadlineIndex = useMemo(() => (state.status === "ready" ? buildDeadlineIndex(state.data, today) : null), [state, today]);
  const coverageFacet = facets.find((f) => f.key === "funding") as Facet<Programme> | undefined;
  const coverageOf = useCallback((p: Programme) => (coverageFacet ? (coverageFacet.values(p) as FundingFilterKey[]) : []), [coverageFacet]);

  const filtered = useMemo(() => {
    if (!programmes) return [];
    const list = applyFilters(programmes, facets, selection, predicates);
    if (!deadlineIndex || sort === "name") return sortByName(list);
    const map = sort === "funding-deadline" ? deadlineIndex.programmeFunding : deadlineIndex.programmeApplication;
    return sortBySoonest(list, (p) => map.get(p.id));
  }, [programmes, facets, selection, predicates, sort, deadlineIndex]);

  const counts = useCallback(
    (key: string) => (programmes ? facetCounts(programmes, facets, selection, key, predicates) : new Map<string, number>()),
    [programmes, facets, selection, predicates],
  );

  // Country options are ordered by how many programmes each holds in the whole catalogue (a stable order that does not
  // jump while filtering); multi-country labels stay their own options and are never folded into one country.
  const countryOrder = useMemo(() => {
    if (!programmes) return [];
    const total = new Map<string, number>();
    programmes.forEach((p) => programmeCountries(p).forEach((c) => total.set(c, (total.get(c) ?? 0) + 1)));
    return [...total.keys()]
      .filter((raw) => raw.trim() !== "" && raw.toLowerCase() !== "unresolved")
      .sort((a, b) => (total.get(b) ?? 0) - (total.get(a) ?? 0) || countrySortKey(a).localeCompare(countrySortKey(b)));
  }, [programmes]);

  const institutionOptions = useMemo<MultiSelectOption[]>(() => {
    if (!programmes || state.status !== "ready") return [];
    const instCounts = counts("institution");
    const names = state.data.institutions?.map((i) => i.name) ?? [...new Set(programmes.map((p) => p.institution).filter(Boolean))];
    return names
      .slice()
      .sort((a, b) => nameSortKey(a).localeCompare(nameSortKey(b)))
      .map((value) => ({ value, label: value, count: instCounts.get(value) ?? 0 }));
  }, [programmes, state, counts]);

  const institutionCountries = useMemo(() => {
    const map = new Map<string, string[]>();
    if (state.status === "ready") state.data.institutions?.forEach((i) => map.set(i.name, i.countries));
    return map;
  }, [state]);

  const columns = useMemo<Column<Programme>[]>(
    () => [
      {
        key: "name",
        header: "Programme",
        rowHeader: true,
        sortValue: (p) => nameSortKey(p.name),
        cell: (p) => (
          <span className="ap-table__primary">
            <Link to={`/programmes/${p.id}`} className="ap-table__title ap-dx-clamp" title={p.name}>
              {p.name}
            </Link>
            <span className="ap-table__sub">{p.institution}</span>
          </span>
        ),
      },
      {
        key: "country",
        header: "Country",
        sortValue: (p) => countrySortKey(p.countries[0] ?? ""),
        cell: (p) => <ProgrammePlace programme={p} />,
      },
      {
        key: "funding",
        header: "Funding coverage",
        sortValue: (p) => FUNDING_FILTER_ORDER.indexOf(coverageOf(p)[0] ?? "none"),
        cell: (p) => {
          const w = coverageWords(coverageOf(p));
          return (
            <span className={w.none ? "ap-muted-line" : undefined}>
              {w.primary}
              {w.more > 0 && <span className="ap-muted-line num"> +{w.more} other</span>}
            </span>
          );
        },
      },
      {
        key: "deadline",
        header: "Next application deadline",
        sortValue: (p) => deadlineIndex?.programmeApplication.get(p.id)?.event.localDate ?? null,
        cell: (p) => <DeadlineDisplay variant="cell" deadline={asDisplayDeadline(deadlineIndex?.programmeApplication.get(p.id))} today={today} />,
      },
      {
        key: "funding-deadline",
        header: "Next funding deadline",
        sortValue: (p) => deadlineIndex?.programmeFunding.get(p.id)?.event.localDate ?? null,
        cell: (p) => <DeadlineDisplay variant="cell" deadline={asDisplayDeadline(deadlineIndex?.programmeFunding.get(p.id))} today={today} />,
      },
      {
        key: "english",
        header: "English",
        sortValue: (p) => englishSummary(p).text,
        cell: (p) => {
          const e = englishSummary(p);
          return <span className={e.captured ? undefined : "ap-cell-unknown"}>{e.text}</span>;
        },
      },
      {
        key: "research",
        header: "Research",
        sortValue: (p) => p.verification.researchStatus,
        cell: (p) => <ResearchDepth status={p.verification.researchStatus} variant="inline" />,
      },
    ],
    [deadlineIndex, coverageOf, today],
  );

  // ---------- quick preview: URL state, Escape and focus ----------
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const focusOnOpen = useRef(false);
  const returnFocusTo = useRef<string | null>(null);
  const previewProgramme = previewId && programmes ? (programmes.find((p) => p.id === previewId) ?? null) : null;
  const paneMode = layout === "wide" && !isPhone;
  const openPreview = useCallback(
    (id: string) => {
      focusOnOpen.current = true;
      returnFocusTo.current = id;
      qs.update({ [Q.preview]: id });
    },
    [qs],
  );
  const closePreview = useCallback(() => {
    const back = returnFocusTo.current ?? previewId;
    qs.update({ [Q.preview]: null });
    // Focus returns to the control that opened the preview (or the row's quick-look button after a reload).
    requestAnimationFrame(() => {
      const el = back ? Array.from(document.querySelectorAll<HTMLElement>("[data-preview-id]")).find((b) => b.dataset.previewId === back) : undefined;
      el?.focus();
    });
  }, [qs, previewId]);

  useEffect(() => {
    if (!previewProgramme || !paneMode) return;
    if (focusOnOpen.current) {
      focusOnOpen.current = false;
      previewHeading.current?.focus({ preventScroll: false });
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target as Element | null;
      if (t?.closest("input, select, textarea, dialog, .ap-multiselect")) return;
      closePreview();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [previewProgramme, paneMode, closePreview]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState message={state.message} />;

  const byId = privateOverlay.result.status === "ready" ? privateOverlay.result.byProgrammeId : undefined;
  const total = state.data.programmes.length;
  const shown = filtered.slice(0, limit);
  const englishCov = englishCoverage(state.data.programmes);
  const sportsCov = sportsCoverage(state.data.programmes);
  const advSecondary = advSpecs.filter((f) => !(PRIMARY_ADV as readonly string[]).includes(f.key));
  const secondaryCount = advSecondary.reduce((n, f) => n + (selection[f.key]?.length ?? 0), 0);
  const advCount = advSpecs.reduce((n, f) => n + (selection[f.key]?.length ?? 0), 0);
  const filterCount = countries.length + institutions.length + funding.length + advCount + (inDepthOnly ? 1 : 0) + (fundingOnly ? 1 : 0) + (multiOnly ? 1 : 0);
  const activeCount = filterCount + (query.trim() ? 1 : 0);
  const advOptions = (f: AdvancedFacetSpec): MultiSelectOption[] => {
    const c = counts(f.key);
    return f.order.map((v) => ({ value: v, label: f.labels[v] ?? v, description: f.hints?.[v], count: c.get(v) ?? 0 }));
  };
  // "Has a funding route" (on) and "No linked funding route" (selected) exclude each other. Both stay selected
  // as the user set them; the conflict is explained, with one-click ways out.
  const contradiction = fundingOnly && funding.includes("none");
  const noun = (n: number) => (n === 1 ? "programme" : "programmes");
  const countLabel = filtered.length === total ? `${total} programmes` : `${filtered.length} of ${total} programmes`;

  // Phones show the list only (a wide table does not fit); the saved or linked choice is kept for larger screens.
  const shownView: View = isPhone ? "cards" : view;
  const showRail = layout !== "narrow" && !isPhone && !(paneMode && previewProgramme);
  const sheetPlacement = isPhone ? "bottom" : "side";
  const compareFull = compareIds.length >= MAX_COMPARE;
  const toggleCompare = (id: string) => qs.update({ [Q.compare]: toggleId(compareIds, id, MAX_COMPARE).join(",") || null });
  const programmeNames = new Map(state.data.programmes.map((p) => [p.id, p.name]));

  function clearAll() {
    qs.update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  }

  const appliedChips: (AppliedChip & { atom: FilterAtom })[] = [
    ...(query.trim()
      ? [{ key: "q", label: `Search: “${query.trim()}”`, remove: () => qs.update({ [Q.query]: null }), atom: { id: "q", label: `Search “${query.trim()}”`, predicate: "q" } }]
      : []),
    ...(fundingOnly ? [{ key: "funded", label: "Has a funding route", remove: () => qs.update({ [Q.funded]: null }), atom: { id: "funded", label: "Has a funding route", predicate: "funded" } }] : []),
    ...(inDepthOnly ? [{ key: "depth", label: "Researched in depth", remove: () => qs.update({ [Q.depth]: null }), atom: { id: "depth", label: "Researched in depth", predicate: "depth" } }] : []),
    ...(multiOnly ? [{ key: "multi", label: "Multi-country", remove: () => qs.update({ [Q.multi]: null }), atom: { id: "multi", label: "Multi-country", predicate: "multi" } }] : []),
    ...funding.map((f) => ({
      key: `f-${f}`,
      label: FUNDING_FILTER_LABEL[f],
      remove: () => qs.update({ [Q.funding]: funding.filter((x) => x !== f) }),
      visual: (
        <span className="ap-chip__inst">
          <Wallet size={14} aria-hidden="true" />
          {FUNDING_FILTER_LABEL[f]}
        </span>
      ),
      atom: { id: `f-${f}`, label: FUNDING_FILTER_LABEL[f], facet: "funding", value: f },
    })),
    ...countries.map((c) => ({
      key: `c-${c}`,
      label: countryOptionLabel(c),
      remove: () => qs.update({ [Q.country]: countries.filter((x) => x !== c) }),
      visual: <CountryFlag label={c} />,
      atom: { id: `c-${c}`, label: countryOptionLabel(c), facet: "country", value: c },
    })),
    ...institutions.map((i) => ({
      key: `i-${i}`,
      label: i,
      remove: () => qs.update({ [Q.institution]: institutions.filter((x) => x !== i) }),
      visual: (
        <span className="ap-chip__inst">
          <University size={14} aria-hidden="true" />
          {i}
        </span>
      ),
      atom: { id: `i-${i}`, label: i, facet: "institution", value: i },
    })),
    ...advSpecs.flatMap((f) =>
      (selection[f.key] ?? []).map((v) => ({
        key: `${f.key}-${v}`,
        label: `${f.label}: ${f.labels[v] ?? v}`,
        remove: () => qs.update({ [f.key]: (selection[f.key] ?? []).filter((x) => x !== v) }),
        atom: { id: `${f.key}-${v}`, label: `${f.label}: ${f.labels[v] ?? v}`, facet: f.key, value: v },
      })),
    ),
  ];
  const suggestion =
    filtered.length === 0 && !contradiction
      ? mostRestrictiveFilter(
          state.data.programmes,
          facets,
          selection,
          namedPredicates,
          appliedChips.map((c) => c.atom),
        )
      : null;
  const suggestionChip = suggestion ? appliedChips.find((c) => c.atom.id === suggestion.atom.id) : undefined;

  const primarySpec = (key: string) => advSpecs.find((f) => f.key === key)!;
  const advFacet = (key: (typeof PRIMARY_ADV)[number], extra?: { limit?: number; note?: string }) => {
    const f = primarySpec(key);
    return (
      <FacetGroup
        legend={f.label}
        options={facetOptions(f.order, f.labels, counts(f.key), f.hints)}
        selected={selection[f.key] ?? []}
        onChange={(v) => qs.update({ [f.key]: v })}
        noun="programmes"
        limit={extra?.limit}
        note={extra?.note}
      />
    );
  };

  const countryCounts = counts("country");
  const facetPanel = (
    <div className="ap-dx-facets">
      <div className="ap-dx-facets__toggles" role="group" aria-label="Quick filters">
        <ToggleChip pressed={fundingOnly} onChange={(v) => qs.update({ [Q.funded]: v })}>
          Has a funding route
        </ToggleChip>
        <ToggleChip pressed={inDepthOnly} onChange={(v) => qs.update({ [Q.depth]: v })}>
          Researched in depth
        </ToggleChip>
        <ToggleChip pressed={multiOnly} onChange={(v) => qs.update({ [Q.multi]: v })}>
          Multi-country
        </ToggleChip>
      </div>
      <FacetGroup
        legend="Funding coverage"
        options={facetOptions(FUNDING_FILTER_ORDER, FUNDING_FILTER_LABEL, counts("funding"))}
        selected={funding}
        onChange={(v) => qs.update({ [Q.funding]: v })}
        noun="programmes"
        note={
          funding.length > 0 && !contradiction
            ? "Coverage says what a linked route can pay for. It does not mean the route is open this year, that you are eligible, or that an award is made. A programme matches when any of its routes has a selected coverage."
            : "What a linked route can pay for, not an award. “Tuition and living costs” contributes to living costs; whether it covers them all is not assessed."
        }
      />
      <FacetGroup
        legend="Country"
        options={countryOrder.map((value) => ({ value, label: countryOptionLabel(value), count: countryCounts.get(value) ?? 0 }))}
        selected={countries}
        onChange={(v) => qs.update({ [Q.country]: v })}
        noun="programmes"
        limit={8}
        renderLabel={(o) => <CountryFlag label={o.value} />}
        note="Joint and multi-country programmes are listed under each of their countries and never assigned to one."
      />
      <div className="ap-dx-facet ap-dx-facet--select">
        <MultiSelect
          label="University"
          icon={<University size={16} />}
          options={institutionOptions}
          selected={institutions}
          onChange={(v) => qs.update({ [Q.institution]: v })}
          panelWidth={420}
          searchPlaceholder="Search universities and consortia"
          renderOption={(o) => {
            const cs = (institutionCountries.get(o.value) ?? []).filter((c) => c.toLowerCase() !== "unresolved");
            return (
              <span className="ap-instopt">
                <span className="ap-instopt__name">{o.label}</span>
                <span className="ap-instopt__meta">
                  {isConsortiumLabel(o.value) && <span className="ap-instopt__tag">Consortium or joint</span>}
                  {cs.slice(0, 3).map((c) => (
                    <CountryFlag key={c} label={c} display="compact" />
                  ))}
                  {cs.length > 3 && <span className="ap-instopt__more num">+{cs.length - 3}</span>}
                </span>
              </span>
            );
          }}
        />
      </div>
      {advFacet("deadline", { note: "Published dates only." })}
      {advFacet("discipline")}
      {advFacet("english", { limit: 6, note: "Accepted is not the same as mandatory. A text-only requirement matches only “text only”." })}
      {advFacet("ielts")}
      <details className="ap-dx-all" open={secondaryCount > 0 ? true : undefined}>
        <summary className="ap-dx-all__summary">
          All filters
          {secondaryCount > 0 && <span className="ap-dx-bar__badge num">{secondaryCount}</span>}
        </summary>
        {(Object.keys(FACET_GROUP_LABEL) as AdvancedGroup[])
          .filter((g) => advSecondary.some((f) => f.group === g))
          .map((g) => (
            <fieldset key={g} className="ap-dx-all__group">
              <legend className="ap-dx-all__legend">{FACET_GROUP_LABEL[g]}</legend>
              <div className="ap-dx-all__grid">
                {advSecondary
                  .filter((f) => f.group === g)
                  .map((f) => (
                    <MultiSelect key={f.key} label={f.label} options={advOptions(f)} selected={selection[f.key] ?? []} onChange={(v) => qs.update({ [f.key]: v })} searchable={false} panelWidth={380} />
                  ))}
              </div>
              {g === "english" && (
                <p className="ap-dx-facet__note num">
                  Coverage: structured English tests or routes are captured for {englishCov.structured} of {total} programmes, timing for {englishCov.timing};{" "}
                  {englishCov.textOnly} have the requirement as text only and {englishCov.notCaptured} have nothing captured. These filters read structured data only,
                  so a text-only programme matches only “text only”. Accepting IELTS does not make IELTS mandatory, and an English-medium degree is never treated as
                  an automatic exemption.
                </p>
              )}
              {g === "sports" && (
                <p className="ap-dx-facet__note num">
                  Coverage: the sports review classified {sportsCov.dedicated + sportsCov.pathway} programmes ({sportsCov.dedicated} dedicated sports degrees,{" "}
                  {sportsCov.pathway} technical degrees with a documented pathway). {sportsCov.lead} more are on the sports-analytics lead list without a sports review.
                  Partnerships and placements are shown word for word on each profile and are not filterable. A research group or past thesis does not guarantee
                  supervision, data access or a placement.
                </p>
              )}
            </fieldset>
          ))}
        <p className="ap-dx-facet__note">
          Filters use structured catalogue fields only. “Not captured” means the catalogue has no value yet, never “no”. Academic background is not filterable
          yet because prerequisites are not structured.
        </p>
      </details>
    </div>
  );

  const previewBody = previewProgramme && (
    <ProgrammePreview
      ref={previewHeading}
      programme={previewProgramme}
      today={today}
      application={deadlineIndex?.programmeApplication.get(previewProgramme.id) ?? null}
      funding={deadlineIndex?.programmeFunding.get(previewProgramme.id) ?? null}
      coverage={coverageOf(previewProgramme)}
      compare={{ on: compareIds.includes(previewProgramme.id), full: compareFull, onToggle: () => toggleCompare(previewProgramme.id) }}
      onClose={paneMode ? closePreview : undefined}
      headingId={`${uid}-preview-title`}
    />
  );

  return (
    <div className="ap-page ap-dx-page">
      <div className="ap-page__header ap-dx-header">
        <h1 className="ap-page__title">Explore programmes</h1>
        <p className="ap-page__lede num">
          {total} catalogued postgraduate programmes, soonest deadline first.
        </p>
      </div>

      <div ref={widthRef} className="ap-dx" data-layout={layout} data-rail={showRail ? "true" : undefined} data-preview={paneMode && previewProgramme ? "true" : undefined}>
        <div className="ap-dx__search">
          <SearchInput value={query} onChange={(v) => qs.update({ [Q.query]: v })} placeholder="Search programmes, universities or cities" />
        </div>

        {showRail && (
          <aside className="ap-dx__rail" aria-label="Filters">
            {facetPanel}
          </aside>
        )}

        <section className="ap-dx__results" aria-label="Results">
          <ResultsBar
            count={countLabel}
            sort={{ value: sort, options: SORTS.map((v) => ({ value: v, label: SORT_LABEL[v] })), onChange: (v) => setSort((SORTS as readonly string[]).includes(v) ? (v as Sort) : "deadline") }}
            filters={showRail ? undefined : { activeCount: filterCount, open: filtersOpen, onOpen: () => setFiltersOpen(true) }}
          >
            {!isPhone && (
              <SegmentedControl<View>
              label="Results view"
              size="sm"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: "cards", label: "List", icon: <List size={16} /> },
                { value: "table", label: "Table", icon: <Rows3 size={16} /> },
              ]}
              />
            )}
            {shownView === "cards" && !isPhone && !(paneMode && previewProgramme) && (
              <SegmentedControl<Density>
                label="Density"
                size="sm"
                value={density}
                onChange={(v) => qs.update({ [Q.density]: v === "compact" ? "compact" : null })}
                options={[
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
                ]}
              />
            )}
          </ResultsBar>

          {contradiction && (
            <div className="ap-callout" data-tone="caution" role="note">
              <span className="ap-callout__icon" aria-hidden="true">
                <TriangleExclamationPoint size={18} />
              </span>
              <div className="ap-callout__body">
                <p className="ap-callout__title">Two filters exclude each other</p>
                <p className="ap-callout__text">
                  “Has a funding route” keeps only programmes with a route, while “No linked funding route” asks for programmes without one, so that option cannot
                  match. Both stay applied until you choose.
                </p>
                <div className="ap-callout__actions">
                  <Button size="sm" onClick={() => qs.update({ [Q.funded]: null })}>
                    Turn off “Has a funding route”
                  </Button>
                  <Button size="sm" onClick={() => qs.update({ [Q.funding]: funding.filter((f) => f !== "none") })}>
                    Remove “No linked funding route”
                  </Button>
                </div>
              </div>
            </div>
          )}

          <AppliedFilters chips={appliedChips} onClearAll={clearAll} />

          {filtered.length === 0 ? (
            <NoResults
              title="No programmes match these filters"
              noun="programmes"
              suggestion={suggestion ? { label: suggestion.atom.label, count: suggestion.count } : null}
              onRemoveSuggestion={suggestionChip?.remove}
              onClearAll={activeCount > 0 ? clearAll : undefined}
              message={
                contradiction
                  ? funding.length === 1
                    ? "“Has a funding route” and “No linked funding route” cannot both be true. Remove one of them, or clear all filters."
                    : "“Has a funding route” rules out “No linked funding route”, and no programme matches the other selections."
                  : undefined
              }
            />
          ) : shownView === "cards" ? (
            <div className="ap-dx-list" data-density={density} role="list" aria-label={`Programmes, ${shown.length} of ${filtered.length} shown`}>
              {shown.map((p) => (
                <div role="listitem" key={p.id} className="ap-dx-list__item">
                  <ProgrammeCard
                    programme={p}
                    today={today}
                    assessment={byId?.get(p.id)}
                    coverage={coverageOf(p)}
                    deadline={asDisplayDeadline(sort === "funding-deadline" ? deadlineIndex?.programmeFunding.get(p.id) : deadlineIndex?.programmeApplication.get(p.id))}
                    deadlineLabel={sort === "funding-deadline" ? "Next funding deadline" : "Next application deadline"}
                    preview={
                      isPhone
                        ? undefined
                        : {
                            selected: previewProgramme?.id === p.id,
                            onOpen: () => (previewProgramme?.id === p.id && paneMode ? closePreview() : openPreview(p.id)),
                            controls: paneMode && previewProgramme?.id === p.id ? PREVIEW_PANE_ID : undefined,
                          }
                    }
                    compare={{ on: compareIds.includes(p.id), full: compareFull, onToggle: () => toggleCompare(p.id) }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <DataTable caption={`Programmes, ${shown.length} of ${filtered.length} shown`} captionHidden columns={columns} rows={filtered} limit={limit} rowKey={(p) => p.id} />
          )}

          {filtered.length > shown.length && (
            <div className="ap-more-results">
              <p className="ap-muted-line num">
                Showing {shown.length} of {filtered.length}
              </p>
              <Button onClick={() => setPaging({ signature: filterSignature, limit: limit + PAGE_SIZE })}>Show {Math.min(PAGE_SIZE, filtered.length - shown.length)} more</Button>
            </div>
          )}
        </section>

        {paneMode && previewProgramme && (
          <aside id={PREVIEW_PANE_ID} className="ap-dx__preview" aria-labelledby={`${uid}-preview-title`}>
            {previewBody}
          </aside>
        )}
      </div>

      {!showRail && (
        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          placement={sheetPlacement}
          resultLabel={`Show ${filtered.length} ${noun(filtered.length)}`}
          activeCount={filterCount}
          onClearAll={() => qs.update(Object.fromEntries(FILTER_KEYS.filter((k) => k !== Q.query).map((k) => [k, null])))}
        >
          {filtersOpen && facetPanel}
        </FilterSheet>
      )}

      {!paneMode && previewProgramme && (
        <Sheet open onClose={closePreview} title="Quick look" placement={isPhone ? "bottom" : "side"}>
          {previewBody}
        </Sheet>
      )}

      <CompareTray ids={compareIds} names={programmeNames} onClear={() => qs.update({ [Q.compare]: null })} />
    </div>
  );
}
