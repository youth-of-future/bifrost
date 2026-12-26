// AP-06 derived planner logic: readiness, employment history, eligibility suggestions, suggested preparation
// items and personal calendar items. Pure functions over the planner snapshot and the public catalogue.
//
// Ground rules (from the brief and D-89..D-93):
// - readiness counts actual preparation items; unknown is never treated as done or not applicable;
// - every percentage names its denominator; readiness is not an admission probability;
// - eligibility suggestions are transparent and reviewable; a similar degree title never makes anyone eligible;
// - no credit conversion, no hours inferred from dates or modes, overlapping employment never double-counted;
// - personal targets never overwrite official deadlines.
import type { CatalogueScholarship, DeadlineEvent, ExplorerDataset, Programme } from "../types/explorer";
import type {
  ApplicationRecord,
  ApplicationRequirement,
  Assessment,
  AssessmentArea,
  AssessmentStatus,
  EmploymentPeriod,
  EnglishEvidence,
  PlannerData,
  RequirementCategory,
} from "./types";
import { newRequirement } from "./records";
import { eventHasId } from "../data/deadlines";

// ---------- labels ----------

export const STAGE_LABEL: Record<string, string> = {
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

export const ACTIVE_STAGES = ["considering", "preparing", "ready", "submitted", "awaiting-decision", "interview", "conditional-offer", "unconditional-offer"];
export const SUBMITTED_STAGES = ["submitted", "awaiting-decision", "interview", "conditional-offer", "unconditional-offer", "accepted", "deferred", "rejected"];

export const ASSESSMENT_STATUS_LABEL: Record<AssessmentStatus, string> = {
  "appears-satisfied": "Appears satisfied based on available evidence",
  "potentially-satisfied": "Potentially satisfied, verification required",
  "evidence-missing": "Evidence missing",
  unclear: "Requirement unclear",
  "potential-mismatch": "Potential mismatch",
  "explicit-mismatch": "Explicit mismatch supported by evidence",
  "not-applicable": "Not applicable",
};

export const ASSESSMENT_AREA_LABEL: Record<AssessmentArea, string> = {
  academic: "Academic admission",
  english: "English requirements",
  scholarship: "Scholarship eligibility",
  "nationality-residency": "Nationality or residency",
  "work-experience": "Work experience",
  leadership: "Leadership",
  financial: "Financial conditions",
  nomination: "Nomination",
  "return-obligation": "Return or service obligations",
  documents: "Document requirements",
};

export const REQUIREMENT_CATEGORY_LABEL: Record<RequirementCategory, string> = {
  document: "Documents",
  english: "English evidence",
  referee: "Referees",
  academic: "Academic",
  funding: "Funding",
  condition: "Conditions",
  other: "Other",
};

export const REQUIREMENT_STATUS_LABEL: Record<string, string> = {
  unknown: "Status unknown",
  "not-started": "Not started",
  "in-progress": "In progress",
  ready: "Ready",
  submitted: "Submitted",
  "not-applicable": "Not applicable",
  waived: "Waived",
};

export const REFEREE_STATUS_LABEL: Record<string, string> = {
  identified: "Referee identified",
  "agreement-requested": "Agreement requested",
  agreed: "Agreed",
  "draft-prepared": "Draft prepared",
  "letter-received": "Letter received",
  "request-sent": "Request sent",
  "submission-owner-confirmed": "Submission confirmed by you (receipt not verified)",
  "receipt-verified": "Submission receipt verified",
  declined: "Declined",
  unknown: "Status unknown",
};

// ---------- readiness ----------

export interface Ratio {
  done: number;
  total: number;
  /** Items whose status is unknown (counted in `total`, never in `done`). */
  unknown: number;
}

const ratio = (done: number, total: number, unknown = 0): Ratio => ({ done, total, unknown });
export const percent = (r: Ratio) => (r.total === 0 ? null : Math.round((r.done / r.total) * 100));

const REQ_DONE = new Set(["ready", "submitted", "waived"]);
const REF_DONE = new Set(["letter-received", "submission-owner-confirmed", "receipt-verified"]);

export interface Readiness {
  byCategory: Record<RequirementCategory, Ratio>;
  referees: Ratio;
  tasks: Ratio;
  eligibility: Ratio & { mismatches: number };
  overall: Ratio;
  /** True when referee requests stand in for referee-category requirement items in the overall figure (no double count). */
  refereeRequirementsCovered: boolean;
  /** Human sentence naming the denominator. */
  explanation: string;
  /** What the figure does not mean (always shown with it). */
  limits: string;
}

/** Readiness of one application from its own preparation items. Not-applicable items leave the denominator
 * (the user said so explicitly); unknown items stay in it and count as not ready. */
export function applicationReadiness(app: ApplicationRecord, data: PlannerData): Readiness {
  const cats = {} as Record<RequirementCategory, Ratio>;
  const reqs = app.requirements.filter((r) => r.status !== "not-applicable");
  for (const c of ["document", "english", "referee", "academic", "funding", "condition", "other"] as RequirementCategory[]) {
    const items = reqs.filter((r) => r.category === c);
    cats[c] = ratio(items.filter((r) => REQ_DONE.has(r.status)).length, items.length, items.filter((r) => r.status === "unknown").length);
  }
  const refReqs = data.refereeRequests.filter((r) => r.applicationId === app.id && r.status !== "declined");
  const referees = ratio(refReqs.filter((r) => REF_DONE.has(r.status)).length, refReqs.length, refReqs.filter((r) => r.status === "unknown").length);
  const tasks = data.tasks.filter((t) => t.applicationId === app.id && t.status !== "dropped");
  const taskRatio = ratio(tasks.filter((t) => t.status === "done").length, tasks.length);
  const assessments = data.assessments.filter((a) => a.applicationId === app.id && a.status !== "not-applicable");
  const eligibility = {
    ...ratio(assessments.filter((a) => a.status === "appears-satisfied").length, assessments.length, assessments.filter((a) => a.status === "unclear").length),
    mismatches: assessments.filter((a) => a.status === "potential-mismatch" || a.status === "explicit-mismatch").length,
  };
  // A referee requirement ("2 references") and the referee requests that fulfil it are the same preparation work:
  // when requests exist they stand in for the referee requirement items, so nothing is counted twice.
  const refereeRequirementsCovered = refReqs.length > 0 && cats.referee.total > 0;
  const counted = refereeRequirementsCovered ? reqs.filter((r) => r.category !== "referee") : reqs;
  const reqDone = counted.filter((r) => REQ_DONE.has(r.status)).length;
  const overall = ratio(
    reqDone + referees.done + taskRatio.done,
    counted.length + referees.total + taskRatio.total,
    counted.filter((r) => r.status === "unknown").length + referees.unknown,
  );
  const explanation =
    overall.total === 0
      ? "No preparation items recorded yet, so readiness cannot be calculated."
      : `${overall.done} of ${overall.total} preparation items you recorded are ready (requirements, referee requests and tasks for this application; ${overall.unknown} with unknown status count as not ready${refereeRequirementsCovered ? "; referee requests stand in for the referee requirement, so it is not counted twice" : ""}).`;
  const limits =
    "Readiness measures only the items recorded here. 100% does not mean every official requirement is met: requirements the catalogue has not captured cannot be counted, and unknown items are never treated as satisfied. Eligibility reviews are separate, and this is not an admission probability.";
  return { byCategory: cats, referees, tasks: taskRatio, eligibility, overall, refereeRequirementsCovered, explanation, limits };
}

// ---------- employment history ----------

function monthIndex(ym: string): number {
  const [y, m] = ym.slice(0, 7).split("-").map(Number);
  return y * 12 + (m - 1);
}

export interface EmploymentSummary {
  /** Distinct calendar months with at least one paid role (internships and volunteering excluded). */
  distinctMonths: number;
  /** Months in which two or more paid roles at different organisations overlap. */
  concurrentMonths: number;
  /** Periods without stated weekly hours (hours are never inferred). */
  periodsWithoutHours: number;
  periods: number;
}

/** Month-level summary of paid employment. Boundary months may be partial; overlapping periods are counted
 * once; same-organisation consecutive roles are not "concurrent". */
export function employmentSummary(periods: EmploymentPeriod[], today: string): EmploymentSummary {
  const paid = periods.filter((p) => p.start && p.mode !== "internship" && p.mode !== "volunteer");
  const months = new Map<number, Set<string>>();
  for (const p of paid) {
    const end = p.end ?? (p.current ? today : p.start)!;
    for (let m = monthIndex(p.start!); m <= monthIndex(end); m++) {
      const set = months.get(m) ?? new Set<string>();
      set.add((p.organisation ?? p.id).trim().toLowerCase());
      months.set(m, set);
    }
  }
  return {
    distinctMonths: months.size,
    concurrentMonths: [...months.values()].filter((s) => s.size > 1).length,
    periodsWithoutHours: paid.filter((p) => p.weeklyHours === null).length,
    periods: paid.length,
  };
}

// ---------- eligibility suggestions ----------

export interface Suggestion {
  area: AssessmentArea;
  key: string;
  text: string;
  claimIds: string[];
  status: AssessmentStatus;
  reason: string;
}

const num = (s: string | null | undefined) => {
  const n = s ? Number.parseFloat(s) : NaN;
  return Number.isFinite(n) ? n : null;
};

function testMatches(exam: string, userType: string): "exact" | "variant" | null {
  const e = exam.toLowerCase();
  const u = userType.toLowerCase();
  if (u.startsWith("ielts")) {
    if (!e.includes("ielts")) return null;
    if (u.includes("general")) return e.includes("general") ? "exact" : null;
    return e.includes("academic") ? "exact" : e.includes("general") ? null : "variant";
  }
  if (u.startsWith("toefl ibt")) return e.includes("toefl") ? (e.includes("ibt") ? "exact" : "variant") : null;
  return e.includes(u) ? "exact" : null;
}

/** English suggestion from structured requirements and the user's recorded evidence. Only completed tests with
 * recorded scores can "appear satisfied"; an English-medium degree is at most "potentially satisfied". */
export function englishSuggestion(p: Programme, evidence: EnglishEvidence[]): Suggestion {
  const tests = p.english?.tests ?? [];
  const alts = p.english?.alternatives ?? [];
  const claimIds = [...new Set([...tests.flatMap((t) => t.claimIds), ...alts.flatMap((a) => a.claimIds)])];
  const base = { area: "english" as const, key: "english:routes", claimIds };
  const text =
    tests.length + alts.length > 0
      ? `Accepted: ${tests.map((t) => `${t.exam}${t.overall ? ` ${t.overall}` : ""}`).join("; ") || "no test listed"}${alts.length ? `; ${alts.length} alternative route(s) with conditions` : ""}`
      : "English requirement not structured in the catalogue";
  if (tests.length + alts.length === 0) {
    return { ...base, text, status: "unclear", reason: (p.facts?.english?.length ?? 0) > 0 ? "Read the English requirement text in the programme profile and record your own assessment." : "The catalogue has not captured this programme's English requirement." };
  }
  const completed = evidence.filter((e) => e.kind === "test-completed" && e.testType && num(e.scores?.overall) !== null);
  for (const ev of completed) {
    for (const t of tests) {
      const match = testMatches(t.exam, ev.testType!);
      const need = num(t.overall);
      if (!match || need === null) continue;
      const have = num(ev.scores!.overall)!;
      const compShort = Object.entries(t.components ?? {}).filter(([k, v]) => {
        const req = num(v);
        const got = num((ev.scores as unknown as Record<string, string | null>)[k]);
        return req !== null && (got === null || got < req);
      });
      if (have >= need && compShort.length === 0 && match === "exact")
        return { ...base, text, status: "appears-satisfied", reason: `Your ${ev.testType} overall ${have} meets the stated ${need}${t.components ? " and the stated component minimums" : ""}. Check the test-date rule${t.dateRule ? ` (“${t.dateRule}”)` : ""} and any scholarship-specific requirement.` };
      if (have >= need && compShort.length === 0)
        return { ...base, text, status: "potentially-satisfied", reason: `Your ${ev.testType} score meets the stated ${t.exam} minimum, but the source does not name the exact test variant. Verify with the programme.` };
      return { ...base, text, status: "potential-mismatch", reason: `Your ${ev.testType} result (${have}${compShort.length ? `; below or missing for ${compShort.map(([k]) => k).join(", ")}` : ""}) is below a stated minimum of ${need}.` };
    }
  }
  const hasMoi = evidence.some((e) => e.kind === "moi-certificate" || e.kind === "english-medium-degree");
  const moiRoute = alts.find((a) => a.type === "medium-of-instruction" || a.type === "exemption");
  if (hasMoi && moiRoute)
    return { ...base, text, status: "potentially-satisfied", reason: `You recorded English-medium evidence and the programme lists a route with conditions: “${moiRoute.conditions ?? "conditions not captured"}”. Whether your degree meets these conditions needs verification; it is not an automatic exemption.` };
  if (completed.length > 0 || hasMoi)
    return { ...base, text, status: "evidence-missing", reason: "Your recorded English evidence does not match a listed test or route for this programme." };
  return { ...base, text, status: "evidence-missing", reason: "No completed English test or English-medium evidence is recorded in your profile." };
}

const WORK_RE = /\b(work experience|working experience|employment|professional experience|hours of work|work hours)\b/i;
const LEADER_RE = /\bleadership\b/i;

export function eligibilitySuggestions(
  p: Programme,
  routes: CatalogueScholarship[],
  data: PlannerData,
  today: string,
): Suggestion[] {
  const out: Suggestion[] = [englishSuggestion(p, data.englishEvidence)];
  const academic = p.facts?.academic ?? [];
  out.push({
    area: "academic",
    key: "academic:requirements",
    text: academic.length ? academic.slice(0, 2).map((f) => f.text).join(" | ") : p.academic.prerequisitesSummary ?? "Academic requirement not captured",
    claimIds: academic.map((f) => f.claimId),
    status: "unclear",
    reason: "Academic fit is never decided automatically (a similar degree title is not enough). Compare your qualification with the stated requirement and record your own assessment.",
  });
  const employment = data.profile[0]?.employment ?? [];
  for (const s of routes) {
    out.push({
      area: "scholarship",
      key: `scholarship:${s.id}`,
      text: s.eligibility.length ? `${s.name}: ${s.eligibility[0].text}` : `${s.name}: eligibility not captured`,
      claimIds: s.eligibility.map((c) => c.claimId),
      status: "unclear",
      reason: "Scholarship eligibility is reviewed by you against the source wording; nationality, residency and category rules are not matched automatically.",
    });
    const allText = s.eligibility.map((c) => c.text).join(" ");
    if (WORK_RE.test(allText)) {
      const sum = employmentSummary(employment, today);
      out.push({
        area: "work-experience",
        key: `work:${s.id}`,
        text: `${s.name}: work-experience condition in the source`,
        claimIds: s.eligibility.filter((c) => WORK_RE.test(c.text)).map((c) => c.claimId),
        status: sum.periods === 0 || sum.periodsWithoutHours > 0 ? "evidence-missing" : "unclear",
        reason:
          sum.periods === 0
            ? "No paid employment recorded in your profile."
            : `${sum.distinctMonths} distinct months of paid employment recorded (overlaps counted once). ${sum.periodsWithoutHours > 0 ? `${sum.periodsWithoutHours} period(s) have no stated weekly hours; hours are never estimated from dates or job type.` : "Check the hour or year threshold against certified evidence."}`,
      });
    }
    if (LEADER_RE.test(allText)) {
      const acts = (data.profile[0]?.activities ?? []).filter((a) => a.kind === "leadership");
      out.push({
        area: "leadership",
        key: `leadership:${s.id}`,
        text: `${s.name}: leadership condition in the source`,
        claimIds: s.eligibility.filter((c) => LEADER_RE.test(c.text)).map((c) => c.claimId),
        status: acts.length ? "unclear" : "evidence-missing",
        reason: acts.length ? `${acts.length} leadership activit${acts.length === 1 ? "y" : "ies"} recorded; whether they meet the scheme's definition and certification rules needs your review.` : "No leadership activity recorded in your profile.",
      });
    }
    if (s.obligations.length) {
      out.push({
        area: "return-obligation",
        key: `obligation:${s.id}`,
        text: `${s.name}: ${s.obligations[0].text}`,
        claimIds: s.obligations.map((c) => c.claimId),
        status: "unclear",
        reason: "A return, service or residence obligation is stated. Review whether it is acceptable to you before applying.",
      });
    }
  }
  return out;
}

/** Saved reviews override suggestions with the same key; suggestions without a review stay visibly unreviewed. */
export function mergeAssessments(suggestions: Suggestion[], saved: Assessment[]) {
  return suggestions.map((s) => ({ suggestion: s, saved: saved.find((a) => a.requirementKey === s.key) ?? null }));
}

// ---------- suggested preparation items ----------

const DOC_STATUSES_TO_SUGGEST = new Set(["Required", "Optional", "Conditional"]);

/** Requirement-backed checklist suggestions for ONE application (never generated for the whole catalogue).
 * The user reviews and picks; nothing is added automatically. */
export function suggestedRequirements(p: Programme | null, routes: CatalogueScholarship[], app: ApplicationRecord): ApplicationRequirement[] {
  const existing = new Set(app.requirements.map((r) => r.label.toLowerCase()));
  const out: ApplicationRequirement[] = [];
  const add = (r: ApplicationRequirement) => {
    if (!existing.has(r.label.toLowerCase())) out.push(r);
  };
  if (p) {
    for (const d of p.documentRequirements)
      if (DOC_STATUSES_TO_SUGGEST.has(d.status)) add(newRequirement({ category: "document", label: `${d.type} (${d.status.toLowerCase()})`, origin: "catalogue", sourceRefs: ["catalogue document requirements"] }));
    if ((p.english?.tests.length ?? 0) + (p.english?.alternatives.length ?? 0) > 0 || (p.facts?.english?.length ?? 0) > 0)
      add(
        newRequirement({
          category: "english",
          label: "English language evidence",
          origin: "catalogue",
          sourceRefs: [...new Set([...(p.english?.tests ?? []).flatMap((t) => t.claimIds), ...(p.facts?.english ?? []).map((f) => f.claimId)])].slice(0, 6),
        }),
      );
    const refs = Number.parseInt(p.referenceRequirements.mandatoryTotal ?? "", 10);
    if (Number.isFinite(refs) && refs > 0)
      add(newRequirement({ category: "referee", label: `${refs} reference${refs === 1 ? "" : "s"} (stated mandatory total)`, origin: "catalogue", sourceRefs: ["catalogue reference requirements"] }));
    if ((p.facts?.academic?.length ?? 0) > 0)
      add(newRequirement({ category: "academic", label: "Check the academic admission requirements", origin: "catalogue", sourceRefs: p.facts!.academic!.map((f) => f.claimId).slice(0, 6) }));
    if (p.academic.greRequired === "Yes (mandatory)") add(newRequirement({ category: "academic", label: "GRE result", origin: "catalogue", sourceRefs: ["catalogue academic requirements"] }));
  }
  for (const s of routes) {
    add(newRequirement({ category: "funding", label: `Funding application: ${s.name}`, origin: "catalogue", sourceRefs: s.eligibility.map((c) => c.claimId).slice(0, 4) }));
  }
  return out;
}

/** Catalogue deadline events relevant to an application: the opportunity itself and its selected routes. */
export function applicationEvents(data: ExplorerDataset, app: { opportunityId: string; fundingRoutes: { id: string | null }[]; deadlineIds: string[] }): DeadlineEvent[] {
  const ids = new Set([app.opportunityId, ...app.fundingRoutes.map((r) => r.id).filter((x): x is string => !!x)]);
  return (data.deadlines ?? []).filter((e) => app.deadlineIds.some((d) => eventHasId(e, d)) || e.opportunityIds.some((x) => ids.has(x)));
}

// ---------- personal calendar ----------

export interface PersonalItem {
  id: string;
  date: string;
  kind: "task" | "target" | "english-test" | "referee";
  title: string;
  /** Link inside the app (no personal data in the URL beyond record ids, which are random). */
  to: string;
  done: boolean;
  relatedDeadlineId: string | null;
}

export function personalItems(data: PlannerData): PersonalItem[] {
  const out: PersonalItem[] = [];
  for (const t of data.tasks) {
    if (!t.dueDate || t.status === "dropped") continue;
    out.push({ id: t.id, date: t.dueDate.slice(0, 10), kind: t.kind === "target" ? "target" : "task", title: t.title, to: "/tasks", done: t.status === "done", relatedDeadlineId: t.deadlineId });
  }
  for (const e of data.englishEvidence) {
    if (!e.testDate || !(e.kind === "test-booked" || e.kind === "test-planned" || e.kind === "test-completed")) continue;
    const label = e.kind === "test-booked" ? (e.bookingConfirmed ? "booked" : "booking not confirmed") : e.kind === "test-planned" ? "planned" : "taken";
    out.push({ id: e.id, date: e.testDate.slice(0, 10), kind: "english-test", title: `${e.testType ?? "English test"} (${label})`, to: "/documents?tab=english", done: e.kind === "test-completed", relatedDeadlineId: null });
  }
  const refName = new Map(data.referees.map((r) => [r.id, r.name]));
  for (const r of data.refereeRequests) {
    if (!r.dueDate) continue;
    out.push({ id: r.id, date: r.dueDate.slice(0, 10), kind: "referee", title: `Reference due: ${refName.get(r.refereeId) ?? "referee"}`, to: "/referees", done: REF_DONE.has(r.status), relatedDeadlineId: r.deadlineId });
  }
  return out.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.date)).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** Catalogue events connected to the user's own opportunities: shortlisted, applied, and selected routes. */
export function myCatalogueEventIds(data: ExplorerDataset, planner: PlannerData): Set<string> {
  const ids = new Set<string>();
  for (const s of planner.shortlist) [s.opportunityId, ...s.fundingRouteIds].forEach((x) => ids.add(x));
  for (const a of planner.applications) [a.opportunityId, ...a.fundingRoutes.map((r) => r.id).filter((x): x is string => !!x)].forEach((x) => ids.add(x));
  const explicit = new Set(planner.applications.flatMap((a) => a.deadlineIds));
  return new Set((data.deadlines ?? []).filter((e) => [e.id, ...(e.aliasIds ?? [])].some((d) => explicit.has(d)) || e.opportunityIds.some((x) => ids.has(x))).map((e) => e.id));
}

const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = ch;
    } else cur += ch;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}
const compact = (d: string) => d.replace(/-/g, "");
function nextDay(d: string): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/** PRIVATE calendar export of personal items only (all-day events). Titles only: no notes, no application
 * references, no contact details. The file is generated in the browser and saved by the user. */
export function buildPersonalIcs(items: PersonalItem[], stampIso: string): string {
  const stamp = stampIso.replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const kindLabel = { task: "Task", target: "Personal target", "english-test": "English test", referee: "Referee" } as const;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bifrost//Personal planner (private)//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:My planner (private)"];
  for (const i of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${i.id}@personal.application-planner.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(i.date)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(i.date))}`,
      `SUMMARY:${icsEscape(`[Personal] ${kindLabel[i.kind]}: ${i.title}`)}`,
      `DESCRIPTION:${icsEscape("Personal planner item (not an official deadline).")}`,
      `STATUS:${i.done ? "CANCELLED" : "CONFIRMED"}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
