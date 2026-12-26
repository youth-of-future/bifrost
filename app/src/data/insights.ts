// AP-05 derived views over the public catalogue: advanced programme facets, information completeness by area,
// and scholarship facets. Every value is read from structured fields; free text is never parsed into a verdict.
// Missing information is its own value ("not captured"), so unknown never silently becomes "no".
import { SPORTS_FOCUS_LABEL, SPORTS_FOCUS_ORDER, SPORTS_RELEVANCE_HINT, SPORTS_RELEVANCE_LABEL, SPORTS_RELEVANCE_ORDER, sportsFocusValues, sportsRelevanceValue } from "./sports";
import type { CatalogueScholarship, DeadlineEvent, ExplorerDataset, Fact, Programme, ProgrammeFactArea } from "../types/explorer";
import { COVERAGE_LABEL, COVERAGE_ORDER, daysBetween, hasFundingRoute } from "./catalogue";
import type { Facet } from "./filtering";

export const NOT_CAPTURED = "not-captured";

// ---------- discipline ----------

export const DISCIPLINE_LABEL: Record<string, string> = {
  "data-cs-ai": "Data science, computer science and AI",
  "sports-analytics": "Sports analytics and sports technology",
  "other-technical": "Other technical fields",
  [NOT_CAPTURED]: "Discipline not recorded",
};

export function disciplineValue(p: Programme): string {
  return p.discipline ?? NOT_CAPTURED;
}

// ---------- intake ----------

export const INTAKE_LABEL: Record<string, string> = {
  "2027-28": "2027/28 intake",
  "previous-cycle": "Previous cycle only (historical)",
  other: "Other intake wording",
  [NOT_CAPTURED]: "Intake not captured",
};

export function intakeValue(p: Programme): string {
  const t = (p.intake ?? "").toLowerCase();
  if (!t) return NOT_CAPTURED;
  if (t.includes("previous cycle") || /2026\/27/.test(t)) return "previous-cycle";
  if (t.includes("2027")) return "2027-28";
  return "other";
}

// ---------- duration ----------

export const DURATION_ORDER = ["up-to-12", "13-18", "19-24", "over-24", NOT_CAPTURED] as const;
export const DURATION_LABEL: Record<string, string> = {
  "up-to-12": "Up to 12 months",
  "13-18": "13 to 18 months",
  "19-24": "19 to 24 months",
  "over-24": "More than 24 months",
  [NOT_CAPTURED]: "Duration not captured",
};

export function durationValue(p: Programme): string {
  const m = p.duration?.months;
  if (m === undefined || m === null) return NOT_CAPTURED;
  return m <= 12 ? "up-to-12" : m <= 18 ? "13-18" : m <= 24 ? "19-24" : "over-24";
}

// ---------- application deadlines and availability ----------

const APPLICATION_PURPOSES = ["Full-scholarship application", "Other funding round", "General admission / self-funded"];

export function applicationDeadlines(p: Programme) {
  return p.deadlines.filter((d) => APPLICATION_PURPOSES.includes(d.purpose));
}

export const DEADLINE_WINDOW_ORDER = ["within-30", "31-90", "over-90", "passed", NOT_CAPTURED] as const;
export const DEADLINE_WINDOW_LABEL: Record<string, string> = {
  "within-30": "Next 30 days",
  "31-90": "In 31 to 90 days",
  "over-90": "More than 90 days away",
  passed: "All captured deadlines have passed",
  [NOT_CAPTURED]: "No application deadline captured",
};

export function deadlineWindowValue(p: Programme, today: string): string {
  const ds = applicationDeadlines(p);
  if (ds.length === 0) return NOT_CAPTURED;
  const next = ds
    .map((d) => daysBetween(today, d.date))
    .filter((n): n is number => n !== null && n >= 0)
    .sort((a, b) => a - b)[0];
  if (next === undefined) return "passed";
  return next <= 30 ? "within-30" : next <= 90 ? "31-90" : "over-90";
}

export const AVAILABILITY_ORDER = ["open", "opens-later", "opening-unknown", "closed", NOT_CAPTURED] as const;
export const AVAILABILITY_LABEL: Record<string, string> = {
  open: "Open now (opening date has passed)",
  "opens-later": "Opens later",
  "opening-unknown": "Deadline ahead, opening date not captured",
  closed: "Closed for the captured rounds",
  [NOT_CAPTURED]: "No application round captured",
};

/** Whether applications are open, from captured opening and closing dates only. A closing date alone never
 * makes a round "open". */
export function availabilityValues(p: Programme, today: string): string[] {
  const ds = applicationDeadlines(p);
  if (ds.length === 0) return [NOT_CAPTURED];
  const upcoming = ds.filter((d) => d.date >= today);
  if (upcoming.length === 0) return ["closed"];
  const out = new Set<string>();
  for (const d of upcoming) out.add(!d.opensOn ? "opening-unknown" : d.opensOn <= today ? "open" : "opens-later");
  return AVAILABILITY_ORDER.filter((k) => out.has(k));
}

// ---------- funding availability ----------

export const FUNDING_AVAILABILITY_LABEL: Record<string, string> = {
  "current-cycle": "Route recorded for the current cycle",
  "not-confirmed": "Route recorded, current cycle not confirmed",
  none: "No linked funding route",
};

export function fundingAvailabilityValue(p: Programme): string {
  if (!hasFundingRoute(p)) return "none";
  return p.scholarships.some((s) => s.currentCycle) ? "current-cycle" : "not-confirmed";
}

// ---------- English evidence ----------

export const ENGLISH_ORDER = [
  "ielts-academic",
  "ielts-unspecified",
  "ielts-general",
  "toefl-ibt",
  "toefl-other",
  "pte-academic",
  "cambridge",
  "other-test",
  "moi",
  "exemption",
  "interview",
  "text-only",
  NOT_CAPTURED,
] as const;
export const ENGLISH_LABEL: Record<string, string> = {
  "ielts-academic": "IELTS Academic accepted",
  "ielts-unspecified": "IELTS accepted (variant not stated)",
  "ielts-general": "IELTS General Training accepted",
  "toefl-ibt": "TOEFL iBT accepted",
  "toefl-other": "Other TOEFL format accepted",
  "pte-academic": "PTE Academic accepted",
  cambridge: "Cambridge English accepted",
  "other-test": "Other documented test accepted (e.g. Duolingo, LanguageCert, English 6)",
  moi: "Medium-of-instruction route (conditions apply)",
  exemption: "Conditional exemption route (e.g. previous education, nationality)",
  interview: "Interview can assess English",
  "text-only": "Requirement captured as text only",
  [NOT_CAPTURED]: "English requirement not captured",
};
export const ENGLISH_HINT: Record<string, string> = {
  moi: "An English-medium degree or certificate may be accepted under the programme's stated conditions. It is not an unconditional exemption.",
  exemption: "An exemption exists for applicants who meet specific conditions (country, institution, degree or duration).",
  "text-only": "The programme's English rules are recorded as source text but not broken down by test.",
  "ielts-academic": "Accepted is not the same as mandatory: other tests or routes may also be accepted.",
};

function testClass(exam: string): string {
  const e = exam.toLowerCase();
  if (e.includes("ielts")) return e.includes("general") ? "ielts-general" : e.includes("academic") ? "ielts-academic" : "ielts-unspecified";
  if (e.includes("toefl")) return e.includes("ibt") ? "toefl-ibt" : "toefl-other";
  if (e.includes("pte")) return "pte-academic";
  if (e.includes("cambridge")) return "cambridge";
  return "other-test";
}

export function englishValues(p: Programme): string[] {
  const out = new Set<string>();
  const en = p.english;
  en?.tests.forEach((t) => out.add(testClass(t.exam)));
  en?.alternatives.forEach((a) => out.add(a.type === "medium-of-instruction" ? "moi" : a.type === "interview" ? "interview" : "exemption"));
  if (out.size === 0 && ((p.facts?.english?.length ?? 0) > 0 || p.englishRequirements.testsAccepted)) out.add("text-only");
  if (out.size === 0) out.add(NOT_CAPTURED);
  return ENGLISH_ORDER.filter((k) => out.has(k));
}

export const ENGLISH_TIMING_LABEL: Record<string, string> = {
  "at-application": "Evidence required with the application",
  "after-offer": "Evidence may follow a conditional offer (before enrolment)",
  "separate-deadline": "Separate or later English deadline",
  "after-admission": "Evidence permitted after admission, before enrolment",
  unclear: "Timing wording unclear",
  [NOT_CAPTURED]: "Timing not captured",
};

// How the captured English routes are structured. "Tests only" means no alternative route was captured - it is not
// proof that a test is mandatory, because coverage is incomplete.
export const ENGLISH_ROUTE_ORDER = ["tests-only", "tests-and-alternative", "alternative-only", "text-only", NOT_CAPTURED] as const;
export const ENGLISH_ROUTE_LABEL: Record<string, string> = {
  "tests-only": "Tests listed; no alternative route captured",
  "tests-and-alternative": "Tests and an alternative route with conditions",
  "alternative-only": "Alternative route only (no test captured)",
  "text-only": "Requirement captured as text only",
  [NOT_CAPTURED]: "English requirement not captured",
};
export const ENGLISH_ROUTE_HINT: Record<string, string> = {
  "tests-only": "Not proof that a test is mandatory: an alternative route may exist but not be captured yet.",
};

export function englishRouteValue(p: Programme): string {
  const t = p.english?.tests.length ?? 0;
  const a = p.english?.alternatives.length ?? 0;
  if (t && a) return "tests-and-alternative";
  if (t) return "tests-only";
  if (a) return "alternative-only";
  return (p.facts?.english?.length ?? 0) > 0 || p.englishRequirements.testsAccepted ? "text-only" : NOT_CAPTURED;
}

/** Lowest IELTS (Academic or variant not stated) overall score the programme states, or null. General Training rows
 * are excluded; a row without a numeric overall is ignored. */
export function ieltsOverallMinimum(p: Programme): number | null {
  const scores = (p.english?.tests ?? [])
    .filter((t) => /ielts/i.test(t.exam) && !/general/i.test(t.exam))
    .map((t) => Number.parseFloat(t.overall ?? ""))
    .filter((n) => Number.isFinite(n));
  return scores.length ? Math.min(...scores) : null;
}

export const IELTS_CEILINGS = [5.5, 6, 6.5, 7, 7.5] as const;
export const IELTS_ORDER = [...IELTS_CEILINGS.map((n) => `le-${n.toFixed(1)}`), "no-ielts-score", NOT_CAPTURED];
export const IELTS_LABEL: Record<string, string> = {
  ...Object.fromEntries(IELTS_CEILINGS.map((n) => [`le-${n.toFixed(1)}`, `IELTS overall ${n.toFixed(1)} or lower required`])),
  "no-ielts-score": "Structured tests captured, but no IELTS overall score",
  [NOT_CAPTURED]: "No structured English tests captured",
};
export const IELTS_HINT: Record<string, string> = {
  "le-6.5": "Matches programmes whose lowest stated IELTS overall is 6.5 or below. Component minimums still apply.",
};

/** Cumulative buckets: a programme asking for 6.0 matches "6.0 or lower", "6.5 or lower" and so on. */
export function ieltsValues(p: Programme): string[] {
  const min = ieltsOverallMinimum(p);
  if (min !== null) return IELTS_CEILINGS.filter((c) => min <= c).map((c) => `le-${c.toFixed(1)}`);
  return (p.english?.tests.length ?? 0) + (p.english?.alternatives.length ?? 0) > 0 ? ["no-ielts-score"] : [NOT_CAPTURED];
}

/** Counts for the coverage note beside the English filters: how many programmes have structured English data. */
export function englishCoverage(programmes: Programme[]) {
  const c = { structured: 0, textOnly: 0, notCaptured: 0, timing: 0 };
  for (const p of programmes) {
    const v = englishRouteValue(p);
    if (v === "text-only") c.textOnly++;
    else if (v === NOT_CAPTURED) c.notCaptured++;
    else c.structured++;
    if (p.english?.timing) c.timing++;
  }
  return c;
}

export function englishTimingValue(p: Programme): string {
  return p.english?.timing ?? NOT_CAPTURED;
}

// ---------- assessments, tuition, fees ----------

export const ASSESSMENT_LABEL: Record<string, string> = {
  "gre-required": "GRE required",
  "gre-optional": "GRE optional",
  interview: "Interview required",
  [NOT_CAPTURED]: "Not captured",
};

export function assessmentValues(p: Programme): string[] {
  const out: string[] = [];
  if (p.academic.greRequired === "Yes (mandatory)") out.push("gre-required");
  if (p.academic.greRequired === "Optional") out.push("gre-optional");
  if (p.academic.interviewRequired === "Yes") out.push("interview");
  return out.length ? out : [NOT_CAPTURED];
}

const TUITION_ATTRS = ["tuition_international", "tuition_fees"];

export function tuitionFacts(p: Programme): Fact[] {
  return (p.facts?.fees ?? []).filter((f) => TUITION_ATTRS.includes(f.attribute));
}

export const TUITION_LABEL: Record<string, string> = {
  "no-tuition": "No tuition stated for the applicant group",
  stated: "Tuition amount stated",
  "text-only": "Tuition described without an amount",
  [NOT_CAPTURED]: "Tuition not captured",
};

export function tuitionValue(p: Programme): string {
  const facts = tuitionFacts(p).filter((f) => !f.previousCycle);
  const amounts = facts.map((f) => f.amount).filter((a): a is string => a !== null && a.trim() !== "");
  if (amounts.some((a) => Number(a) > 0) || (p.costs?.tuitionYear ?? 0) > 0) return "stated";
  if (amounts.length > 0 && amounts.every((a) => Number(a) === 0)) return "no-tuition";
  if (facts.length > 0) return "text-only";
  return NOT_CAPTURED;
}

export const FEE_LABEL: Record<string, string> = {
  "no-fee": "No application fee stated",
  "fee-stated": "Application fee stated",
  waiver: "Fee waiver mentioned",
  [NOT_CAPTURED]: "Application fee not captured",
};

export function applicationFeeValues(p: Programme): string[] {
  const out = new Set<string>();
  const fees = p.facts?.fees ?? [];
  if (p.applicationFee !== null) out.add(p.applicationFee === 0 ? "no-fee" : "fee-stated");
  for (const f of fees) {
    if (f.attribute === "application_fee" && f.amount !== null) out.add(Number(f.amount) === 0 ? "no-fee" : "fee-stated");
    if (f.attribute === "fee_waiver") out.add("waiver");
  }
  if (out.size === 0) out.add(NOT_CAPTURED);
  return ["no-fee", "fee-stated", "waiver", NOT_CAPTURED].filter((k) => out.has(k));
}

// ---------- completeness by information area ----------

export const COMPLETENESS_AREAS = [
  "identity",
  "academic",
  "english",
  "fees",
  "funding",
  "deadlines",
  "application",
  "documents",
  "relevance",
  "evidence",
] as const;
export type CompletenessArea = (typeof COMPLETENESS_AREAS)[number];

export const COMPLETENESS_LABEL: Record<CompletenessArea, string> = {
  identity: "Programme identity",
  academic: "Academic requirements",
  english: "English requirements",
  fees: "Fees",
  funding: "Funding",
  deadlines: "Deadlines",
  application: "Application process",
  documents: "Documents",
  relevance: "Research relevance",
  evidence: "Evidence",
};

export type AreaState = "captured" | "partial" | "missing";

export interface AreaStatus {
  area: CompletenessArea;
  state: AreaState;
  note: string;
}

const has = (p: Programme, a: ProgrammeFactArea) => (p.facts?.[a]?.length ?? 0) > 0;

/** Information completeness per area. This describes what the catalogue has captured - not the applicant's
 * eligibility and not application readiness. */
export function programmeCompleteness(p: Programme): AreaStatus[] {
  const s = (area: CompletenessArea, state: AreaState, note: string): AreaStatus => ({ area, state, note });
  const docsKnown = p.documentRequirements.filter((d) => d.status !== "Unknown").length;
  return [
    p.degree && (p.duration || p.intake)
      ? s("identity", "captured", "Degree, duration or intake recorded")
      : p.degree || p.duration || p.intake || has(p, "overview")
        ? s("identity", "partial", "Some programme facts recorded")
        : s("identity", "missing", "Degree, duration and intake not captured"),
    has(p, "academic")
      ? s("academic", "captured", `${p.facts!.academic!.length} source statement(s)`)
      : p.academic.prerequisitesSummary
        ? s("academic", "partial", "Prerequisite summary only")
        : s("academic", "missing", "No admission requirement captured"),
    (p.english?.tests.length ?? 0) + (p.english?.alternatives.length ?? 0) > 0
      ? s("english", "captured", "Accepted tests or routes structured")
      : has(p, "english") || p.englishRequirements.testsAccepted
        ? s("english", "partial", "Captured as text only")
        : s("english", "missing", "No English requirement captured"),
    tuitionValue(p) === "stated" || tuitionValue(p) === "no-tuition"
      ? s("fees", "captured", "Tuition recorded")
      : has(p, "fees") || p.applicationFee !== null
        ? s("fees", "partial", "Some fee information")
        : s("fees", "missing", "No fee information captured"),
    hasFundingRoute(p)
      ? s("funding", "captured", "Funding route(s) recorded")
      : s("funding", "missing", "No funding route recorded (may be a research gap, not proof that none exists)"),
    applicationDeadlines(p).length > 0
      ? s("deadlines", "captured", `${applicationDeadlines(p).length} application deadline(s)`)
      : p.deadlines.length > 0
        ? s("deadlines", "partial", "Only non-application dates")
        : s("deadlines", "missing", "No deadline captured"),
    has(p, "application")
      ? s("application", "captured", "Application steps or documents described")
      : p.referenceRequirements.mandatoryTotal
        ? s("application", "partial", "Referee count only")
        : s("application", "missing", "Application process not captured"),
    docsKnown >= 2
      ? s("documents", "captured", `${docsKnown} document requirement(s) classified`)
      : docsKnown === 1
        ? s("documents", "partial", "One document requirement classified")
        : s("documents", "missing", "Document requirements not classified"),
    p.discipline
      ? s("relevance", "partial", "Discipline track only; research groups, labs and partnerships not captured")
      : s("relevance", "missing", "Not captured"),
    p.verification.supportingClaimIds.length > 0 || Object.keys(p.facts ?? {}).length > 0
      ? s("evidence", p.verification.researchStatus === "assessed" ? "captured" : "partial", p.verification.researchStatus === "assessed" ? "Researched in depth with sources" : "Sources recorded; not researched in depth")
      : s("evidence", "missing", "No source statements recorded"),
  ];
}

export function completenessSummary(areas: AreaStatus[]) {
  return {
    captured: areas.filter((a) => a.state === "captured").length,
    partial: areas.filter((a) => a.state === "partial").length,
    missing: areas.filter((a) => a.state === "missing").length,
    total: areas.length,
  };
}

// ---------- the advanced programme facets ----------

export interface PersonalIndex {
  shortlisted: Set<string>;
  applicationStage: Map<string, string>;
}

/** Advanced facets (AP-05). Personal facets read only the visitor's own browser-local planner. */
export function advancedProgrammeFacets(today: string, personal: PersonalIndex | null): Facet<Programme>[] {
  const cache = new Map<string, AreaStatus[]>();
  const comp = (p: Programme) => {
    let v = cache.get(p.id);
    if (!v) {
      v = programmeCompleteness(p);
      cache.set(p.id, v);
    }
    return v;
  };
  const facets: Facet<Programme>[] = [
    { key: "discipline", values: (p) => [disciplineValue(p)] },
    { key: "intake", values: (p) => [intakeValue(p)] },
    { key: "duration", values: (p) => [durationValue(p)] },
    { key: "deadline", values: (p) => [deadlineWindowValue(p, today)] },
    { key: "availability", values: (p) => availabilityValues(p, today) },
    { key: "fundavail", values: (p) => [fundingAvailabilityValue(p)] },
    { key: "english", values: englishValues },
    { key: "entiming", values: (p) => [englishTimingValue(p)] },
    { key: "enroute", values: (p) => [englishRouteValue(p)] },
    { key: "ielts", values: ieltsValues },
    { key: "sports", values: (p) => [sportsRelevanceValue(p)] },
    { key: "sportsfocus", values: sportsFocusValues },
    { key: "assess", values: assessmentValues },
    { key: "tuition", values: (p) => [tuitionValue(p)] },
    { key: "appfee", values: applicationFeeValues },
    // AP-09 research facets: read from the small `research` summary; a programme without it is "not captured"
    { key: "rtests", values: (p) => (p.research?.englishTests?.length ? p.research.englishTests : [NOT_CAPTURED]) },
    { key: "rmoi", values: (p) => [p.research?.moi ?? NOT_CAPTURED] },
    { key: "rgre", values: (p) => [p.research?.gre ?? NOT_CAPTURED] },
    { key: "rkind", values: (p) => (p.research?.researchKinds?.length ? p.research.researchKinds : [NOT_CAPTURED]) },
    { key: "rdomain", values: (p) => (p.research?.domains?.length ? p.research.domains : [NOT_CAPTURED]) },
    { key: "captured", values: (p) => comp(p).filter((a) => a.state !== "missing").map((a) => a.area) },
    { key: "gap", values: (p) => comp(p).filter((a) => a.state === "missing").map((a) => a.area) },
  ];
  if (personal) {
    facets.push({ key: "mine", values: (p) => [personal.shortlisted.has(p.id) ? "shortlisted" : "not-shortlisted"] });
    facets.push({ key: "appstage", values: (p) => [personal.applicationStage.get(p.id) ?? "none"] });
  }
  return facets;
}

export type FacetGroup = "programme" | "english" | "sports" | "research" | "costs" | "coverage" | "personal";
export const FACET_GROUP_LABEL: Record<FacetGroup, string> = {
  programme: "Programme and dates",
  english: "English language",
  sports: "Sports relevance",
  research: "Research evidence",
  costs: "Costs and funding",
  coverage: "Research coverage",
  personal: "My planner",
};

export interface AdvancedFacetSpec {
  key: string;
  label: string;
  group: FacetGroup;
  order: readonly string[];
  labels: Record<string, string>;
  hints?: Record<string, string>;
  personal?: boolean;
}

export const STAGE_FILTER_LABEL: Record<string, string> = {
  none: "No application recorded",
  considering: "Considering",
  preparing: "Preparing",
  ready: "Ready for submission",
  submitted: "Submitted",
  "awaiting-decision": "Awaiting decision",
  interview: "Interview or assessment",
  "conditional-offer": "Conditional offer",
  "unconditional-offer": "Unconditional offer",
  accepted: "Accepted",
  deferred: "Deferred",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

// AP-09 research facet vocabularies (values from scripts/research_layer.py)
const R_TEST_ORDER = ["IELTS", "TOEFL", "PTE Academic", "Cambridge English", "Duolingo", "LanguageCert", "Trinity", NOT_CAPTURED];
const R_TEST_LABEL: Record<string, string> = { ...Object.fromEntries(R_TEST_ORDER.map((t) => [t, t])), [NOT_CAPTURED]: "No research evidence" };
const R_MOI_ORDER = ["accepted-conditions", "discretionary", "conditional", "not-accepted-egypt", "unresolved", "not-applicable", NOT_CAPTURED];
const R_MOI_LABEL: Record<string, string> = {
  "accepted-conditions": "MOI route published (conditions apply)",
  discretionary: "Discretionary or case-by-case",
  conditional: "Conditional alternative",
  "not-accepted-egypt": "Egyptian MOI not accepted (ordinary rules)",
  unresolved: "Unresolved or conflicting",
  "not-applicable": "Not applicable",
  [NOT_CAPTURED]: "No research evidence",
};
const R_GRE_LABEL: Record<string, string> = {
  required: "GRE required",
  optional: "GRE optional or recommended",
  "not-required": "GRE not required",
  "not-stated": "GRE not stated",
  [NOT_CAPTURED]: "No research evidence",
};
const R_KIND_ORDER = ["research-group", "thesis-route", "industry-relationship", "research-opportunity", "advertised-project", "paid-research", "sports-relevance", "historical-thesis", "historical-relationship", NOT_CAPTURED];
const R_KIND_LABEL: Record<string, string> = {
  "research-group": "Research group or lab",
  "thesis-route": "Thesis or project route",
  "industry-relationship": "University-industry relationship",
  "research-opportunity": "Research opportunity",
  "advertised-project": "Advertised research project",
  "paid-research": "Paid research opportunity",
  "sports-relevance": "Documented sports relevance",
  "historical-thesis": "Historical thesis",
  "historical-relationship": "Historical relationship",
  [NOT_CAPTURED]: "No research evidence",
};
const R_DOMAIN_ORDER = ["requirements", "english", "curriculum", "finance", "funding", "research", "deadlines", "countries", "corrections", NOT_CAPTURED];
const R_DOMAIN_LABEL: Record<string, string> = {
  requirements: "Admission requirements",
  english: "English and MOI",
  curriculum: "Curriculum",
  finance: "Costs and scenarios",
  funding: "Funding evidence",
  research: "Research environment",
  deadlines: "Deadline observations",
  countries: "Country links",
  corrections: "Corrections and conflicts",
  [NOT_CAPTURED]: "No research detail",
};

export const ADVANCED_FACETS: AdvancedFacetSpec[] = [
  { key: "discipline", group: "programme", label: "Discipline", order: ["data-cs-ai", "sports-analytics", "other-technical", NOT_CAPTURED], labels: DISCIPLINE_LABEL },
  { key: "intake", group: "programme", label: "Intake", order: ["2027-28", "previous-cycle", "other", NOT_CAPTURED], labels: INTAKE_LABEL },
  { key: "duration", group: "programme", label: "Duration", order: DURATION_ORDER, labels: DURATION_LABEL },
  { key: "deadline", group: "programme", label: "Next application deadline", order: DEADLINE_WINDOW_ORDER, labels: DEADLINE_WINDOW_LABEL },
  { key: "availability", group: "programme", label: "Application availability", order: AVAILABILITY_ORDER, labels: AVAILABILITY_LABEL },
  { key: "assess", group: "programme", label: "Tests and interviews", order: ["gre-required", "gre-optional", "interview", NOT_CAPTURED], labels: ASSESSMENT_LABEL },
  { key: "english", group: "english", label: "Accepted English evidence", order: ENGLISH_ORDER, labels: ENGLISH_LABEL, hints: ENGLISH_HINT },
  { key: "ielts", group: "english", label: "IELTS overall required", order: IELTS_ORDER, labels: IELTS_LABEL, hints: IELTS_HINT },
  { key: "enroute", group: "english", label: "English route structure", order: ENGLISH_ROUTE_ORDER, labels: ENGLISH_ROUTE_LABEL, hints: ENGLISH_ROUTE_HINT },
  { key: "entiming", group: "english", label: "English evidence timing", order: ["at-application", "after-offer", "separate-deadline", "after-admission", "unclear", NOT_CAPTURED], labels: ENGLISH_TIMING_LABEL },
  { key: "sports", group: "sports", label: "Sports relevance", order: SPORTS_RELEVANCE_ORDER, labels: SPORTS_RELEVANCE_LABEL, hints: SPORTS_RELEVANCE_HINT },
  { key: "sportsfocus", group: "sports", label: "Sports focus", order: SPORTS_FOCUS_ORDER, labels: SPORTS_FOCUS_LABEL },
  { key: "rtests", group: "research", label: "English tests named in requirements", order: R_TEST_ORDER, labels: R_TEST_LABEL, hints: { [NOT_CAPTURED]: "No researched test evidence for this programme (unknown, not 'no test')." } },
  { key: "rmoi", group: "research", label: "Medium of instruction (Egyptian degree)", order: R_MOI_ORDER, labels: R_MOI_LABEL },
  { key: "rgre", group: "research", label: "GRE (research evidence)", order: ["required", "optional", "not-required", "not-stated", NOT_CAPTURED], labels: R_GRE_LABEL, hints: { "not-stated": "The requirement does not mention the GRE; this is not the same as not required." } },
  { key: "rkind", group: "research", label: "Research and sports evidence", order: R_KIND_ORDER, labels: R_KIND_LABEL, hints: { [NOT_CAPTURED]: "No research evidence recorded (a research gap, not a negative finding)." } },
  { key: "rdomain", group: "research", label: "Research detail available", order: R_DOMAIN_ORDER, labels: R_DOMAIN_LABEL },
  { key: "fundavail", group: "costs", label: "Funding availability", order: ["current-cycle", "not-confirmed", "none"], labels: FUNDING_AVAILABILITY_LABEL },
  { key: "tuition", group: "costs", label: "Tuition", order: ["stated", "no-tuition", "text-only", NOT_CAPTURED], labels: TUITION_LABEL },
  { key: "appfee", group: "costs", label: "Application fee", order: ["fee-stated", "no-fee", "waiver", NOT_CAPTURED], labels: FEE_LABEL },
  { key: "captured", group: "coverage", label: "Information captured", order: COMPLETENESS_AREAS, labels: COMPLETENESS_LABEL },
  { key: "gap", group: "coverage", label: "Research gaps", order: COMPLETENESS_AREAS, labels: COMPLETENESS_LABEL },
  { key: "mine", group: "personal", label: "My shortlist", order: ["shortlisted", "not-shortlisted"], labels: { shortlisted: "On my shortlist", "not-shortlisted": "Not on my shortlist" }, personal: true },
  { key: "appstage", group: "personal", label: "My application status", order: Object.keys(STAGE_FILTER_LABEL), labels: STAGE_FILTER_LABEL, personal: true },
];

// ---------- scholarships ----------

export const ROUTE_LABEL: Record<string, string> = {
  "separate-application": "Separate scholarship application",
  automatic: "Considered automatically with admission",
  "offer-required": "Admission offer required first",
  nomination: "Nomination required",
  unknown: "Application method not stated",
  "no-linked-programme": "No linked programme",
};

export const SCHOLARSHIP_CATEGORY_LABEL: Record<string, string> = {
  "fully-funded": "Described as fully funded by the source",
  tiered: "Tiered awards",
  partial: "Partial funding",
  "tuition-only": "Tuition only",
  "low-tuition": "Low tuition",
  unknown: "Funding category not established",
};

export const RESEARCH_STATUS_LABEL: Record<string, string> = {
  "partially-verified": "Checked on official sources (partly)",
  unverified: "Not yet verified",
};

export const SCH_DEADLINE_LABEL: Record<string, string> = {
  upcoming: "Has an upcoming deadline",
  passed: "Only passed deadlines captured",
  [NOT_CAPTURED]: "No deadline captured",
};

export function scholarshipEvents(data: ExplorerDataset, id: string): DeadlineEvent[] {
  return (data.deadlines ?? []).filter((e) => e.opportunityIds.includes(id));
}

export function scholarshipFacets(data: ExplorerDataset, today: string): Facet<CatalogueScholarship>[] {
  const linksBySch = new Map<string, typeof data.fundingLinks>();
  for (const l of data.fundingLinks ?? []) linksBySch.set(l.scholarshipId, [...(linksBySch.get(l.scholarshipId) ?? []), l]);
  const eventsBySch = new Map<string, DeadlineEvent[]>();
  for (const e of data.deadlines ?? []) for (const id of e.opportunityIds) if (id.startsWith("SCH-")) eventsBySch.set(id, [...(eventsBySch.get(id) ?? []), e]);
  return [
    { key: "country", values: (s) => (s.country ? [s.country] : []) },
    { key: "provider", values: (s) => (s.provider ? [s.provider] : []) },
    {
      key: "coverage",
      values: (s) => {
        const ls = linksBySch.get(s.id) ?? [];
        if (ls.length === 0) return ["no-linked-programme"];
        const set = new Set(ls.map((l) => ((COVERAGE_ORDER as readonly string[]).includes(l.coverage) ? l.coverage : "unknown")));
        return COVERAGE_ORDER.filter((k) => set.has(k));
      },
    },
    { key: "category", values: (s) => [s.fundingCategory || "unknown"] },
    {
      key: "route",
      values: (s) => {
        const ls = linksBySch.get(s.id) ?? [];
        return ls.length ? [...new Set(ls.map((l) => l.applicationRoute || "unknown"))] : ["no-linked-programme"];
      },
    },
    {
      key: "deadline",
      values: (s) => {
        const es = eventsBySch.get(s.id) ?? [];
        if (es.length === 0) return [NOT_CAPTURED];
        return [es.some((e) => e.localDate >= today) ? "upcoming" : "passed"];
      },
    },
    { key: "research", values: (s) => [s.verificationStatus] },
    { key: "linked", values: (s) => [s.programmeIds.length > 0 ? "linked" : "unlinked"] },
  ];
}

export const SCH_COVERAGE_LABEL: Record<string, string> = { ...COVERAGE_LABEL, "no-linked-programme": "No linked programme" };

// ---------- funding routes and living support ----------

export const LIVING_SUPPORT_LABEL: Record<string, string> = {
  "fixed-allowance": "Fixed living allowance stated",
  none: "Source states no living support",
  "not-stated": "Living support not stated",
  "amount-not-stated": "Living support mentioned, amount not stated",
};

/** Catalogue funding links for one programme and the schemes they point at. */
export function programmeRoutes(data: ExplorerDataset, p: Programme) {
  const links = (data.fundingLinks ?? []).filter((l) => l.programmeId === p.id);
  const byId = new Map((data.scholarships ?? []).map((s) => [s.id, s]));
  return { links, schemes: links.map((l) => byId.get(l.scholarshipId)).filter((s): s is NonNullable<typeof s> => !!s) };
}
