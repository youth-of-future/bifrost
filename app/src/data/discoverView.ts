// AP-09.1D discovery view helpers (Programmes, Scholarships, Countries, Research). Pure functions only: they shape
// what the explorer shows and never change what a filter means. Filtering itself stays in filtering.ts, the facet
// values in programmeFilters.ts and insights.ts.
import { applyFilters } from "./filtering";
import type { Facet, Predicate, Selection } from "./filtering";
import { COVERAGE_LABEL } from "./catalogue";
import type { CoverageKey } from "./catalogue";
import { FUNDING_FILTER_LABEL, isMultiCountry } from "./programmeFilters";
import type { FundingFilterKey } from "./programmeFilters";
import { englishRouteValue, ieltsOverallMinimum, tuitionFacts, tuitionValue, NOT_CAPTURED } from "./insights";
import { parseCountryLabel } from "./countries";
import type { Programme } from "../types/explorer";

/** One option of a visible facet, with its faceted count (computed against every other active filter). */
export interface FacetOption {
  value: string;
  label: string;
  count: number;
  hint?: string;
}

export function facetOptions(order: readonly string[], labels: Record<string, string>, counts: Map<string, number>, hints?: Record<string, string>): FacetOption[] {
  return order.map((value) => ({ value, label: labels[value] ?? value, count: counts.get(value) ?? 0, hint: hints?.[value] }));
}

// ---------- the "no results" helper ----------

/** One applied filter as the empty state sees it: a facet value, a named predicate (search, a toggle), or both. */
export interface FilterAtom {
  id: string;
  label: string;
  facet?: string;
  value?: string;
  predicate?: string;
}

/** For an empty or near-empty result: the single applied filter whose removal brings back the most items. Ties go
 * to the filter applied last (atoms are in chip order). Returns null when no single removal brings anything back. */
export function mostRestrictiveFilter<T>(
  items: T[],
  facets: Facet<T>[],
  selection: Selection,
  predicates: Record<string, Predicate<T>>,
  atoms: FilterAtom[],
): { atom: FilterAtom; count: number } | null {
  let best: { atom: FilterAtom; count: number } | null = null;
  for (const atom of atoms) {
    const sel: Selection = { ...selection };
    if (atom.facet && atom.value !== undefined) sel[atom.facet] = (sel[atom.facet] ?? []).filter((v) => v !== atom.value);
    const preds = Object.entries(predicates)
      .filter(([name]) => name !== atom.predicate)
      .map(([, p]) => p);
    const count = applyFilters(items, facets, sel, preds).length;
    if (count > 0 && (!best || count >= best.count)) best = { atom, count };
  }
  return best;
}

// ---------- id lists kept in the URL (preview, compare) ----------

/** Ids from repeated or comma-separated URL values, trimmed, de-duplicated, in first-seen order. */
export function parseIdList(values: string[]): string[] {
  return [...new Set(values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean))];
}

/** Adds or removes an id; adding beyond `max` is refused (the list is returned unchanged). */
export function toggleId(list: string[], id: string, max: number): string[] {
  if (list.includes(id)) return list.filter((x) => x !== id);
  return list.length >= max ? list : [...list, id];
}

// ---------- layout ----------

export type ExplorerLayout = "wide" | "medium" | "narrow";
/** Content width at which the quick preview sits beside the list (1440 px viewport minus the 248 px sidebar). */
export const WIDE_MIN = 1100;
/** Content width at which the facet rail stays beside the results. */
export const RAIL_MIN = 860;

/** Unknown width (no ResizeObserver, first paint in tests) counts as wide: every control is then in the page. */
export function explorerLayout(width: number | null): ExplorerLayout {
  if (width === null || width >= WIDE_MIN) return "wide";
  return width >= RAIL_MIN ? "medium" : "narrow";
}

// ---------- result facts ----------

/** "Today", "Tomorrow", "in 12 days" or "Passed"; null days means the date did not parse. */
export function daysLeftLabel(days: number | null): string {
  if (days === null) return "Date unclear";
  if (days < 0) return "Passed";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `in ${days} days`;
}

/** Urgency is its own dimension (D-72): within 14 days is close, within 45 soon. Always shown with words. */
export function urgency(days: number | null): "close" | "soon" | "later" | "none" {
  if (days === null || days < 0) return "none";
  return days <= 14 ? "close" : days <= 45 ? "soon" : "later";
}

/** Coverage words for a programme's funding routes. "none" is "No linked funding route"; a route whose coverage was not
 * established stays "Coverage not stated". A route never reads as "funded". */
export function coverageWords(keys: FundingFilterKey[]): { primary: string; more: number; none: boolean; all: string[] } {
  const none = keys.length === 1 && keys[0] === "none";
  const words = keys.map((k) => FUNDING_FILTER_LABEL[k] ?? COVERAGE_LABEL[k as CoverageKey] ?? k);
  return { primary: words[0] ?? FUNDING_FILTER_LABEL.unknown, more: Math.max(0, words.length - 1), none, all: words };
}

/** The English requirement in the fewest words: the lowest IELTS overall stated, or what kind of evidence is held. */
export function englishSummary(p: Programme): { text: string; captured: boolean } {
  const min = ieltsOverallMinimum(p);
  if (min !== null) return { text: `IELTS ${min.toFixed(1)}`, captured: true };
  const route = englishRouteValue(p);
  if (route === "tests-only" || route === "tests-and-alternative") return { text: "Tests listed, no IELTS overall", captured: true };
  if (route === "alternative-only") return { text: "Alternative route only", captured: true };
  if (route === "text-only") return { text: "Stated as text only", captured: true };
  return { text: "Not captured", captured: false };
}

/** Tuition as held: stated amounts (own currency, never converted), a stated zero, wording without an amount, or
 * "Not captured". */
export function tuitionSummary(p: Programme): { text: string; captured: boolean } {
  const v = tuitionValue(p);
  if (v === NOT_CAPTURED) return { text: "Not captured", captured: false };
  if (v === "no-tuition") return { text: "No tuition stated for the applicant group", captured: true };
  if (v === "text-only") return { text: "Described without an amount", captured: true };
  const f = tuitionFacts(p).find((x) => !x.previousCycle && x.amount && Number(x.amount) > 0);
  if (f) return { text: `${f.currency ?? "Currency not stated"} ${Number(f.amount).toLocaleString("en-GB")}${f.unit ? ` ${f.unit}` : ""}${f.appliesTo ? ` (${f.appliesTo})` : ""}`, captured: true };
  if (p.costs?.tuitionYear) return { text: `${p.costs.currency ?? "Currency not stated"} ${p.costs.tuitionYear.toLocaleString("en-GB")} per year`, captured: true };
  return { text: "Tuition amount stated", captured: true };
}

/** Where a programme is taught: one country, or several (joint and multi-country programmes are never assigned to one
 * country). Names come from the catalogue labels; "unresolved" stops are left out of the names. */
export function placeSummary(p: Programme): { multi: boolean; names: string[]; jointLabel: string | null } {
  const labels = [...new Set([...p.countries, ...p.mobility.map((m) => m.country)])].filter((c) => c.trim() && c.toLowerCase() !== "unresolved");
  const parsed = labels.map(parseCountryLabel);
  const names = parsed.flatMap((x) => (x.kind === "country" ? [x.name] : x.kind === "joint" ? x.members : []));
  const joint = parsed.find((x) => x.kind === "joint");
  return {
    multi: isMultiCountry(p),
    names: [...new Set(names)],
    jointLabel: joint ? (joint.kind === "joint" && joint.detail ? `Joint programme (${joint.detail})` : "Joint programme") : null,
  };
}
