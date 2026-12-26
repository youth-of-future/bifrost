// Pure selectors over the public catalogue. Every figure the UI shows is derived here from the dataset -
// nothing is estimated, and missing values stay missing (null), never zero.
import type { DeadlineEvent, ExplorerDataset, Programme } from "../types/explorer";
import { countryNameOf, isMultiCountryProgramme } from "./countries";

export interface CatalogueStats {
  programmes: number;
  scholarships: number | null;
  fundingLinks: number | null;
  countries: number;
  institutions: number;
  researchedInDepth: number;
  multiCountry: number;
}

/** Study destinations: distinct countries named by a programme location (country label or mobility stop), counted by
 * country name so a qualified label ("United Kingdom (unconfirmed)") is not a second country; joint, blank and
 * unresolved labels are excluded. Multi-country programmes use the shared AP-07.1 definition. */
export function catalogueStats(data: ExplorerDataset): CatalogueStats {
  const countries = new Set<string>();
  const institutions = new Set<string>();
  for (const p of data.programmes) {
    for (const label of [...p.countries, ...p.mobility.map((m) => m.country)]) {
      const name = countryNameOf(label);
      if (name) countries.add(name);
    }
    if (p.institution) institutions.add(p.institution);
  }
  return {
    programmes: data.programmes.length,
    scholarships: data.scholarships ? data.scholarships.length : null,
    fundingLinks: data.fundingLinks ? data.fundingLinks.length : null,
    countries: countries.size,
    institutions: data.institutions ? data.institutions.length : institutions.size,
    researchedInDepth: data.programmes.filter((p) => p.verification.researchStatus === "assessed").length,
    multiCountry: data.programmes.filter(isMultiCountryProgramme).length,
  };
}

/** Funding-link coverage categories in display order (most to least funding, unknown last). */
export const COVERAGE_ORDER = ["full-cost", "full-tuition", "partial-tuition", "living-only", "unknown"] as const;
export type CoverageKey = (typeof COVERAGE_ORDER)[number];

export const COVERAGE_LABEL: Record<CoverageKey, string> = {
  "full-cost": "Tuition and living costs",
  "full-tuition": "Full tuition",
  "partial-tuition": "Partial tuition",
  "living-only": "Living costs only",
  unknown: "Coverage not stated",
};

export function coverageMix(data: ExplorerDataset): { key: CoverageKey; count: number }[] | null {
  if (!data.fundingLinks) return null;
  const counts = new Map<CoverageKey, number>(COVERAGE_ORDER.map((k) => [k, 0]));
  for (const link of data.fundingLinks) {
    const key = (COVERAGE_ORDER as readonly string[]).includes(link.coverage) ? (link.coverage as CoverageKey) : "unknown";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return COVERAGE_ORDER.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

/** Local calendar date (YYYY-MM-DD) for `now` in the viewer's time zone. */
export function isoToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Whole days from `today` to `isoDate` (both calendar dates); null when the date does not parse. */
export function daysBetween(today: string, isoDate: string): number | null {
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

/** Upcoming catalogue deadline events, soonest first. Ties keep a stable order by time then id. */
export function upcomingDeadlines(data: ExplorerDataset, today: string, limit: number): DeadlineEvent[] {
  if (!data.deadlines) return [];
  return data.deadlines
    .filter((e) => e.localDate >= today)
    .slice()
    .sort(
      (a, b) =>
        a.localDate.localeCompare(b.localDate) ||
        (a.localTime ?? "99:99").localeCompare(b.localTime ?? "99:99") ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

/** Display names for every programme and scholarship id, for labelling shared deadline events. */
export function opportunityNames(data: ExplorerDataset): Map<string, { name: string; institution: string | null; kind: "programme" | "scholarship" }> {
  const names = new Map<string, { name: string; institution: string | null; kind: "programme" | "scholarship" }>();
  data.programmes.forEach((p) => names.set(p.id, { name: p.name, institution: p.institution, kind: "programme" }));
  data.scholarships?.forEach((s) => names.set(s.id, { name: s.name, institution: s.provider || null, kind: "scholarship" }));
  return names;
}

/** True when a programme has at least one linked scholarship route (catalogue map or nested route). */
export function hasFundingRoute(p: Programme): boolean {
  return (p.fundingLinkIds?.length ?? 0) > 0 || p.scholarships.length > 0;
}

/** Number of funding routes shown for a programme (nested routes or catalogue links, whichever is larger). */
export function fundingRouteCount(p: Programme): number {
  return Math.max(p.scholarships.length, p.fundingLinkIds?.length ?? 0);
}

/** The programme's next deadline on or after `today`, else null (past dates are not presented as next). */
export function nextProgrammeDeadline(p: Programme, today: string) {
  return (
    p.deadlines
      .filter((d) => d.date >= today)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "99:99").localeCompare(b.time ?? "99:99"))[0] ?? null
  );
}

export const DEADLINE_KIND_LABEL: Record<string, string> = {
  application: "Application",
  scholarship: "Scholarship",
  documents: "Documents",
  results: "Results",
  acceptance: "Acceptance",
  references: "References",
  nomination: "Nomination",
  "application-window": "Application window",
  "preparation-target": "Preparation target",
  opening: "Opens",
};

/** Sort key for programme names: placeholder names recorded in brackets ("[unidentified course - link only]")
 * sort after real names; otherwise case-insensitive. */
export function nameSortKey(name: string): string {
  const n = name.trim().toLowerCase();
  return n.startsWith("[") ? `\uffff${n}` : n;
}
