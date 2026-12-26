// Deadline-calendar helpers (AP-03B). Everything is derived from the public deadline feed; nothing here invents a
// time, a zone, a category or an event. Conversions reuse the generator's tested zone rules: `utc` is produced by
// scripts/build_outputs.py (calendar_utc), and the browser only formats the
// UTC instant in its own zone.
import type { DeadlineEvent, ExplorerDataset, FundingLink } from "../types/explorer";
import { COVERAGE_LABEL, COVERAGE_ORDER } from "./catalogue";
import type { CoverageKey } from "./catalogue";
import { formatIsoDate } from "./dates";
import type { Facet } from "./filtering";

// ---------- categories (from the generator's existing kinds only) ----------

// AP-09 (DOT-06): entrance exams, English results, acceptance and post-admission steps have their own categories.
export const DEADLINE_CATEGORY_ORDER = [
  "application",
  "registration",
  "exam",
  "scholarship",
  "english",
  "documents",
  "references",
  "nomination",
  "acceptance",
  "post-admission",
  "other",
] as const;
export type DeadlineCategory = (typeof DEADLINE_CATEGORY_ORDER)[number];

export const DEADLINE_CATEGORY_LABEL: Record<DeadlineCategory, string> = {
  application: "Programme application",
  registration: "Entrance-exam registration",
  exam: "Entrance exam",
  scholarship: "Scholarship application",
  english: "English test results",
  documents: "Supporting documents",
  references: "Referee deadlines",
  nomination: "Institutional nomination",
  acceptance: "Admission acceptance",
  "post-admission": "Post-admission steps",
  other: "Other milestones",
};

const KIND_CATEGORY: Record<string, DeadlineCategory> = {
  application: "application",
  "application-window": "application",
  scholarship: "scholarship",
  documents: "documents",
  references: "references",
  nomination: "nomination",
  acceptance: "acceptance",
  exam: "exam",
  "exam-registration": "registration",
  "english-results": "english",
  "post-admission": "post-admission",
};

/** Category of an event kind. Kinds without their own category (results, opening, preparation target, and any
 * future kind) are "Other milestones" - never re-classified from free text. */
export function deadlineCategory(kind: string): DeadlineCategory {
  return KIND_CATEGORY[kind] ?? "other";
}

const OBLIGATION_CATEGORY: Record<string, DeadlineCategory> = {
  "programme-admission": "application",
  "entrance-exam-registration": "registration",
  "scholarship-application": "scholarship",
  "supporting-documents": "documents",
  "english-evidence": "english",
  "referee-submission": "references",
  nomination: "nomination",
  "entrance-exam": "exam",
  "acceptance-enrolment": "acceptance",
  "post-admission": "post-admission",
};

/** AP-07.1: the category shown and filtered on follows the reviewed obligation, so TU Dortmund's entrance-exam
 * registration (captured with kind "application") is never presented as a programme application. Events without
 * a reviewed obligation fall back to their kind. */
export function eventCategory(e: DeadlineEvent): DeadlineCategory {
  return e.obligation ? (OBLIGATION_CATEGORY[e.obligation] ?? "other") : deadlineCategory(e.kind);
}

/** Specific label for the event kind, shown next to the category. */
export const KIND_LABEL: Record<string, string> = {
  application: "Application deadline",
  "application-window": "Application window",
  scholarship: "Scholarship deadline",
  documents: "Document deadline",
  references: "Reference deadline",
  nomination: "Nomination deadline",
  results: "Results date",
  acceptance: "Acceptance deadline",
  opening: "Applications open",
  "preparation-target": "Preparation target",
  exam: "Entrance exam",
  "exam-registration": "Entrance-exam registration",
  "english-results": "English result deadline",
  "post-admission": "Post-admission deadline",
};

// ---------- funding round (the event's own classification) ----------

export const ROUND_ORDER = ["full-scholarship", "other-scholarship", "self-funded", "admission-only", "not-stated", "none"] as const;
export type RoundKey = (typeof ROUND_ORDER)[number];

export const ROUND_LABEL: Record<RoundKey, string> = {
  "full-scholarship": "Full-scholarship round",
  "other-scholarship": "Other scholarship or funding round",
  "self-funded": "Self-funded round",
  "admission-only": "General admission",
  "not-stated": "Round not stated by source",
  none: "No round classification",
};

export function roundKey(e: DeadlineEvent): RoundKey {
  return (ROUND_ORDER as readonly string[]).includes(e.roundFunding ?? "") ? (e.roundFunding as RoundKey) : "none";
}

// ---------- event context (names, places, linked funding) ----------

export interface OpportunityRef {
  id: string;
  kind: "programme" | "scholarship" | "context";
  name: string;
  institution: string | null;
  countries: string[];
}

export interface EventContext {
  opportunities: OpportunityRef[];
  countries: string[];
  institutions: string[];
  /** Funding relationships whose route deadline is one of this event's claims. */
  links: FundingLink[];
  linkedCoverage: CoverageKey[];
}

export type ContextIndex = (e: DeadlineEvent) => EventContext;

/** Builds a memoised resolver from event to its catalogue context. Ids that are not programmes or scholarships
 * (immigration routes, country or university context records) are not in the public export; they are shown as
 * a general procedure with their catalogue id, never given a guessed name or country. */
export function buildContextIndex(data: ExplorerDataset): ContextIndex {
  const opps = new Map<string, OpportunityRef>();
  for (const p of data.programmes) {
    const countries = new Set(p.countries);
    p.mobility.forEach((m) => countries.add(m.country));
    opps.set(p.id, { id: p.id, kind: "programme", name: p.name, institution: p.institution || null, countries: [...countries] });
  }
  for (const s of data.scholarships ?? []) {
    opps.set(s.id, { id: s.id, kind: "scholarship", name: s.name, institution: s.provider || null, countries: s.country ? [s.country] : [] });
  }
  // schema 1.3: public names of general procedures (immigration routes, national or university procedures).
  for (const c of data.contexts ?? []) {
    if (opps.has(c.id)) continue;
    opps.set(c.id, { id: c.id, kind: "context", name: c.name, institution: c.institution, countries: c.country ? [c.country] : [] });
  }
  const linksByClaim = new Map<string, FundingLink[]>();
  for (const l of data.fundingLinks ?? []) {
    if (!l.deadlineClaimId) continue;
    linksByClaim.set(l.deadlineClaimId, [...(linksByClaim.get(l.deadlineClaimId) ?? []), l]);
  }
  const cache = new Map<string, EventContext>();
  return (e) => {
    const hit = cache.get(e.id);
    if (hit) return hit;
    const opportunities = e.opportunityIds.map(
      (id) => opps.get(id) ?? { id, kind: "context" as const, name: `General procedure (${id})`, institution: null, countries: [] },
    );
    const countries = [...new Set(opportunities.flatMap((o) => o.countries))].filter((c) => c.trim() !== "" && c.toLowerCase() !== "unresolved");
    const institutions = [...new Set(opportunities.map((o) => o.institution).filter((x): x is string => !!x))];
    const links = [...new Map(e.claimIds.flatMap((c) => linksByClaim.get(c) ?? []).map((l) => [l.id, l])).values()];
    const coverageSet = new Set(links.map((l) => ((COVERAGE_ORDER as readonly string[]).includes(l.coverage) ? (l.coverage as CoverageKey) : "unknown")));
    const ctx = { opportunities, countries, institutions, links, linkedCoverage: COVERAGE_ORDER.filter((k) => coverageSet.has(k)) };
    cache.set(e.id, ctx);
    return ctx;
  };
}

export const LINKED_COVERAGE_NONE = "none";
export const LINKED_COVERAGE_LABEL: Record<string, string> = { ...COVERAGE_LABEL, none: "No linked funding relationship" };

/** Evidence facet values: the evidence class, plus "conflict" when a registered official-source conflict exists. */
export function evidenceValues(e: DeadlineEvent): string[] {
  return e.conflict ? [e.class, "conflict"] : [e.class];
}

export const EVIDENCE_FILTER_ORDER = ["confirmed", "unconfirmed", "unresolved", "conservative-target", "conflict"] as const;
export const EVIDENCE_FILTER_LABEL: Record<string, string> = {
  confirmed: "Official source checked",
  unconfirmed: "Unconfirmed",
  unresolved: "Unresolved",
  "conservative-target": "Preparation target",
  conflict: "Official sources conflict",
};

export function deadlineFacets(ctx: ContextIndex): Facet<DeadlineEvent>[] {
  return [
    { key: "category", values: (e) => [eventCategory(e)] },
    { key: "country", values: (e) => ctx(e).countries },
    { key: "institution", values: (e) => ctx(e).institutions },
    { key: "round", values: (e) => [roundKey(e)] },
    { key: "coverage", values: (e) => (ctx(e).linkedCoverage.length ? ctx(e).linkedCoverage : [LINKED_COVERAGE_NONE]) },
    { key: "evidence", values: evidenceValues },
  ];
}

/** Text search over the event's names, institutions, ids and published description. */
export function eventMatchesQuery(e: DeadlineEvent, ctx: EventContext, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [e.description, e.id, ...e.opportunityIds, ...ctx.opportunities.map((o) => o.name), ...ctx.institutions].join("\n").toLowerCase();
  return hay.includes(q);
}

// ---------- time display ----------

export type TimeStatus = "date-only" | "converted" | "ambiguous-zone" | "unrecognised-zone";

export function timeStatus(e: DeadlineEvent): TimeStatus {
  if (e.dateOnly || !e.localTime) return "date-only";
  if (e.utc) return "converted";
  return e.zoneNote ? "ambiguous-zone" : "unrecognised-zone";
}

/** The generator's reason for withholding a conversion of an ambiguous zone, as a sentence. */
export function zoneNoteSentence(e: DeadlineEvent): string | null {
  if (!e.zoneNote) return null;
  const t = e.zoneNote.trim();
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`;
}

/** True when the published zone text itself carries a qualification (a suspected page error, uncertainty). */
export function zoneQualification(e: DeadlineEvent): string | null {
  const tz = e.timeZone ?? "";
  if (!/likely|error|unclear|ambiguous|uncertain|\?/i.test(tz)) return null;
  const inner = /\((.*)\)/.exec(tz);
  return inner ? inner[1] : tz;
}

/** "15 Apr 2027, 15:00 Helsinki time (as stated)" or "15 May 2027 · no closing time published". */
export function publishedLabel(e: DeadlineEvent): string {
  if (e.dateOnly || !e.localTime) return `${formatIsoDate(e.localDate)} · no closing time published`;
  return `${formatIsoDate(e.localDate)}, ${e.localTime}${e.timeZone ? ` ${e.timeZone}` : " (zone not stated)"}`;
}

export function utcDate(e: DeadlineEvent): Date | null {
  if (!e.utc) return null;
  const t = Date.parse(e.utc.replace("Z", ":00Z"));
  return Number.isNaN(t) ? null : new Date(t);
}

export function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** The instant in the viewer's own time zone, e.g. "15 Apr 2027, 14:00 (Europe/Copenhagen)". */
export function localLabel(e: DeadlineEvent, timeZone?: string): string | null {
  const d = utcDate(e);
  if (!d) return null;
  const zone = timeZone ?? browserTimeZone() ?? undefined;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}, ${get("hour")}:${get("minute")}${zone ? ` (${zone.replace(/_/g, " ")})` : ""}`;
}

export function relativeDays(days: number | null): string {
  if (days === null) return "Date unclear";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

// ---------- calendar grid ----------

/** Monday-first 6x7 grid of ISO dates covering the month `ym` ("YYYY-MM"). */
export function monthGrid(ym: string): string[] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const start = Date.UTC(y, m - 1, 1 - lead);
  return Array.from({ length: 42 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${LONG_MONTHS[m - 1]} ${y}`;
}

export function isValidMonth(ym: string | null): ym is string {
  return !!ym && /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
}

export function isValidIsoDate(d: string | null): d is string {
  return !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
}

/** Calendar order: date, then published time (date-only last within the day), then id. */
export function compareEvents(a: DeadlineEvent, b: DeadlineEvent): number {
  return a.localDate.localeCompare(b.localDate) || (a.localTime ?? "99:99").localeCompare(b.localTime ?? "99:99") || a.id.localeCompare(b.id);
}

// ---------- ICS export (RFC 5545), user-initiated only ----------

function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold a content line at 75 octets (UTF-8), continuation lines start with one space. */
function icsFold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let curBytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (curBytes + b > limit) {
      out.push(cur);
      cur = "";
      curBytes = 0;
    }
    cur += ch;
    curBytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

function nextDay(iso: string): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export interface IcsOptions {
  snapshotDate: string;
  context: ContextIndex;
}

/** Builds an iCalendar file for the given events. Timed events are exported at their UTC instant only when
 * the generator derived one; date-only events stay all-day (VALUE=DATE); a timed event whose zone could not be
 * recognised is exported as an all-day event and says so - its time is never guessed. DTSTAMP is the catalogue
 * snapshot date, so the same snapshot always produces the same file. */
export function buildIcs(events: DeadlineEvent[], { snapshotDate, context }: IcsOptions): string {
  const stamp = `${compactDate(snapshotDate)}T000000Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bifrost//Catalogue deadline calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Catalogue deadlines",
  ];
  for (const e of events) {
    const ctx = context(e);
    const first = ctx.opportunities[0];
    const more = ctx.opportunities.length - 1;
    const status = timeStatus(e);
    const flags: string[] = [];
    if (e.conflict) flags.push("conflicting sources");
    if (status === "unrecognised-zone") flags.push("time zone unclear");
    if (status === "ambiguous-zone") flags.push("time zone ambiguous, conversion withheld");
    // AP-05: a qualified or uncertain zone never becomes a definitive timed event - all-day, with the published
    // time and the qualification in the summary
    const qualified = !!zoneQualification(e);
    if (qualified) flags.push(`zone as published, time ${e.localTime ?? "not stated"} ${(e.timeZone ?? "").split(" (")[0]} unconfirmed`);
    if (e.class !== "confirmed") flags.push(e.class === "conservative-target" ? "preparation target" : e.class);
    const summary = `${eventKindLabel(e)}: ${first?.name ?? e.id}${more > 0 ? ` (+${more} more)` : ""}${flags.length ? ` [${flags.join("; ")}]` : ""}`;
    const desc = [
      `Published: ${publishedLabel(e)}`,
      zoneQualification(e) ? `Zone qualification (as published): ${zoneQualification(e)}` : null,
      zoneNoteSentence(e) ? `Why no converted time: ${zoneNoteSentence(e)}` : null,
      `Evidence: ${EVIDENCE_FILTER_LABEL[e.class] ?? e.class}${e.evidence[0]?.verifiedOn ? `, verified ${formatIsoDate(e.evidence[0].verifiedOn)}` : ""}`,
      e.conflict ? `Conflict (unresolved): ${e.conflict.note}` : null,
      `Funding round: ${ROUND_LABEL[roundKey(e)]}`,
      ctx.opportunities.length > 1 ? `Applies to: ${ctx.opportunities.map((o) => o.name).join("; ")}` : null,
      `As published: ${e.description}`,
      ...e.sourceUrls.map((u) => `Source: ${u}`),
      `Catalogue snapshot ${formatIsoDate(snapshotDate)} (${e.id}). A deadline is not an offer or award; check the official source before acting.`,
    ].filter((x): x is string => !!x);
    lines.push("BEGIN:VEVENT", `UID:${e.id}@application-planner.local`, `DTSTAMP:${stamp}`);
    const utc = status === "converted" && !qualified && !e.conflict ? e.utc : null;
    if (utc) {
      lines.push(`DTSTART:${utc.replace(/[-:]/g, "").replace("Z", "00Z")}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.localDate)}`, `DTEND;VALUE=DATE:${compactDate(nextDay(e.localDate))}`);
    }
    lines.push(
      `SUMMARY:${icsEscape(summary)}`,
      `CATEGORIES:${icsEscape(DEADLINE_CATEGORY_LABEL[eventCategory(e)])}`,
      `DESCRIPTION:${icsEscape(desc.join("\n"))}`,
      ...(e.sourceUrl ? [`URL:${e.sourceUrl}`] : []),
      `STATUS:${e.class === "confirmed" && !e.conflict ? "CONFIRMED" : "TENTATIVE"}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

// ---------- obligations (schema 1.3) ----------

/** What a deadline obliges, from the generator's `obligation` field (kind default, refined only where a source
 * claim names the obligation explicitly). Older files fall back to the kind. */
export const OBLIGATION_ORDER = [
  "programme-admission",
  "scholarship-application",
  "entrance-exam-registration",
  "entrance-exam",
  "english-evidence",
  "supporting-documents",
  "referee-submission",
  "nomination",
  "acceptance-enrolment",
  "post-admission",
  "results",
  "preparation-target",
  "applications-open",
  "other",
] as const;

export const OBLIGATION_LABEL: Record<string, string> = {
  "programme-admission": "Programme admission",
  "scholarship-application": "Scholarship application",
  "entrance-exam-registration": "Entrance-exam registration",
  "entrance-exam": "Entrance exam",
  "english-evidence": "English-language evidence",
  "supporting-documents": "Supporting documents",
  "referee-submission": "Referee submission",
  nomination: "Nomination",
  "acceptance-enrolment": "Acceptance or enrolment",
  "post-admission": "Post-admission step",
  results: "Results or announcement",
  "preparation-target": "Preparation target (not an official deadline)",
  "applications-open": "Applications open",
  other: "Other milestone",
};

const KIND_OBLIGATION: Record<string, string> = {
  application: "programme-admission",
  "application-window": "programme-admission",
  scholarship: "scholarship-application",
  documents: "supporting-documents",
  references: "referee-submission",
  nomination: "nomination",
  acceptance: "acceptance-enrolment",
  results: "results",
  "preparation-target": "preparation-target",
  opening: "applications-open",
  exam: "entrance-exam",
  "exam-registration": "entrance-exam-registration",
  "english-results": "english-evidence",
  "post-admission": "post-admission",
};

/** True when `id` is this event's id or the id of a reviewed duplicate merged into it (schema 1.4 aliasIds), so
 * planner records saved against an absorbed id keep resolving. */
export function eventHasId(e: DeadlineEvent, id: string): boolean {
  return e.id === id || (e.aliasIds?.includes(id) ?? false);
}

export function obligationOf(e: DeadlineEvent): string {
  return e.obligation ?? KIND_OBLIGATION[e.kind] ?? "other";
}

/** The label shown for an event. The kind label is used unless the reviewed obligation is more specific than the
 * kind implies (AP-07/08: TU Dortmund's entrance-exam registration is captured with kind "application" but is not
 * the programme application, and English-evidence deadlines are captured as document or scholarship deadlines). */
export function eventKindLabel(e: DeadlineEvent): string {
  const ob = obligationOf(e);
  if (ob !== (KIND_OBLIGATION[e.kind] ?? "other") && OBLIGATION_LABEL[ob] && ob !== "other") return `${OBLIGATION_LABEL[ob]} deadline`;
  return KIND_LABEL[e.kind] ?? e.kind;
}
