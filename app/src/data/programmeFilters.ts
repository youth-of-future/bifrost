// Programme-level filter values for the explorer (AP-03B). Every value is read from the public catalogue; a
// programme with no recorded funding route is "none", never "unknown" - "Coverage not stated" means a route
// exists but its coverage was not established.
import type { ExplorerDataset, FundingLink, Programme } from "../types/explorer";
import { COVERAGE_LABEL, COVERAGE_ORDER, hasFundingRoute } from "./catalogue";
import type { CoverageKey } from "./catalogue";
import { parseCountryLabel } from "./countries";
import type { Facet } from "./filtering";

/** Countries a programme touches: its own country labels plus every mobility stop. */
export function programmeCountries(p: Programme): string[] {
  const all = new Set(p.countries);
  p.mobility.forEach((m) => all.add(m.country));
  return Array.from(all);
}

export function isMultiCountry(p: Programme): boolean {
  return p.countries.length > 1 || p.mobility.length > 1 || parseCountryLabel(p.country).kind === "joint";
}

export function countryOptionLabel(raw: string): string {
  const parsed = parseCountryLabel(raw);
  if (parsed.kind === "country") return parsed.qualifier ? `${parsed.name} (${parsed.qualifier})` : parsed.name;
  if (parsed.kind === "joint") return parsed.detail ? `Joint programme (${parsed.detail})` : "Joint programme";
  return parsed.name;
}

/** Funding-coverage filter values: the five relationship coverage classes plus "none" (no linked route). */
export const FUNDING_FILTER_ORDER = [...COVERAGE_ORDER, "none"] as const;
export type FundingFilterKey = (typeof FUNDING_FILTER_ORDER)[number];

export const FUNDING_FILTER_LABEL: Record<FundingFilterKey, string> = {
  ...COVERAGE_LABEL,
  none: "No linked funding route",
};

export const FUNDING_FILTER_HINT: Record<FundingFilterKey, string> = {
  "full-cost": "Pays tuition and contributes to living costs. Whether the living support covers all costs is not assessed.",
  "full-tuition": "Covers the full tuition fee. Living-cost support is not part of this classification.",
  "partial-tuition": "Covers part of the tuition fee.",
  "living-only": "Contributes to living costs only; tuition is not covered.",
  unknown: "A route is recorded, but what it covers was not established.",
  none: "No scholarship or funding route is recorded for this programme in the catalogue.",
};

function asCoverage(value: string): CoverageKey {
  return (COVERAGE_ORDER as readonly string[]).includes(value) ? (value as CoverageKey) : "unknown";
}

/** Coverage classes of a programme's funding routes: catalogue relationships plus routes embedded in the
 * programme record. Each class appears once; a programme without any route is ["none"]. */
export function programmeCoverage(p: Programme, linksById: Map<string, FundingLink>): FundingFilterKey[] {
  const out = new Set<FundingFilterKey>();
  (p.fundingLinkIds ?? []).forEach((id) => {
    const link = linksById.get(id);
    if (link) out.add(asCoverage(link.coverage));
  });
  p.scholarships.forEach((s) => out.add(asCoverage(s.coverage)));
  if (out.size === 0 && !hasFundingRoute(p)) out.add("none");
  if (out.size === 0) out.add("unknown"); // a route id without a resolvable record: coverage not established
  return FUNDING_FILTER_ORDER.filter((k) => out.has(k));
}

export function linksById(data: ExplorerDataset): Map<string, FundingLink> {
  return new Map((data.fundingLinks ?? []).map((l) => [l.id, l]));
}

/** The three explorer facets. Institution identity is the catalogue's institution string (the catalogue has no
 * institution ids); a consortium is one identity under its recorded name, never split into guessed partners. */
export function programmeFacets(data: ExplorerDataset): Facet<Programme>[] {
  const byId = linksById(data);
  const coverageCache = new Map<string, FundingFilterKey[]>();
  return [
    { key: "country", values: programmeCountries },
    { key: "institution", values: (p) => (p.institution ? [p.institution] : []) },
    {
      key: "funding",
      values: (p) => {
        let v = coverageCache.get(p.id);
        if (!v) {
          v = programmeCoverage(p, byId);
          coverageCache.set(p.id, v);
        }
        return v;
      },
    },
  ];
}

/** Whether an institution label names a consortium or several partners rather than one institution. */
export function isConsortiumLabel(name: string): boolean {
  return /consortium|;|\bpartners?\b/i.test(name);
}
