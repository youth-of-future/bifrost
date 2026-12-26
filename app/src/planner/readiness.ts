// AP-09 private readiness workspace: pure helpers over the applicant's own records. Nothing here infers a
// fact: credits stay in their own system, certified hours are never estimated, overlapping employment is never
// counted twice, and a readiness state is only ever what the applicant saved.
import { isDecimal } from "./money";
import type { CourseRecord, EmploymentPeriod, ReadinessArea, ReadinessItem, ReadinessState } from "./types";
import type { StatusTone } from "../components/ui/StatusIndicator";

export const READINESS_STATE_LABEL: Record<ReadinessState, string> = {
  "satisfied-with-evidence": "Satisfied, with evidence",
  "potentially-satisfied": "Potentially satisfied",
  "institutional-confirmation-required": "Institutional confirmation required",
  "evidence-missing": "Evidence missing",
  "not-satisfied": "Not satisfied",
  "not-applicable": "Not applicable",
  unknown: "Unknown (not reviewed)",
};

export const READINESS_STATE_HINT: Record<ReadinessState, string> = {
  "satisfied-with-evidence": "You have linked at least one document that shows the requirement is met.",
  "potentially-satisfied": "It looks met, but the evidence or the institution's reading is not settled.",
  "institutional-confirmation-required": "Only the institution can decide (for example credit recognition or an MOI route).",
  "evidence-missing": "The requirement may be met, but the document is not available yet.",
  "not-satisfied": "You have established that the requirement is not met.",
  "not-applicable": "The requirement does not apply to you or to this application.",
  unknown: "Not reviewed yet. Unknown is not the same as satisfied or not satisfied.",
};

export const READINESS_TONE: Record<ReadinessState, StatusTone> = {
  "satisfied-with-evidence": "ok",
  "potentially-satisfied": "info",
  "institutional-confirmation-required": "accent",
  "evidence-missing": "caution",
  "not-satisfied": "problem",
  "not-applicable": "neutral",
  unknown: "neutral",
};

export const READINESS_AREA_LABEL: Record<ReadinessArea, string> = {
  "academic-profile": "Academic profile",
  "native-credits": "Credits (own system)",
  "course-mapping": "Course mapping",
  recognition: "Degree recognition",
  english: "English",
  gre: "GRE",
  documents: "Documents",
  references: "References",
  employment: "Employment",
  "certified-hours": "Certified hours",
  leadership: "Leadership",
  scholarship: "Scholarship requirements",
  finances: "Finances",
  other: "Other",
};

export interface ReadinessSummary {
  total: number;
  byState: Record<ReadinessState, number>;
}

export function readinessSummary(items: ReadinessItem[]): ReadinessSummary {
  const byState = Object.fromEntries(Object.keys(READINESS_STATE_LABEL).map((k) => [k, 0])) as Record<ReadinessState, number>;
  for (const i of items) byState[i.state]++;
  return { total: items.length, byState };
}

// ---------- employment overlap ----------

/** A plain non-negative decimal (credits and certified figures are never negative). */
export const isAmount = (v: string) => isDecimal(v) && !v.trim().startsWith("-");

const YM_RE = /^(\d{4})-(\d{2})/;
function monthIndex(ym: string): number | null {
  const m = YM_RE.exec(ym);
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
}

/** Month range of a period, or null when its start is unknown or its end is unknown and it is not current. */
function monthRange(p: EmploymentPeriod, today: string): [number, number] | null {
  const start = p.start ? monthIndex(p.start) : null;
  const end = p.end ? monthIndex(p.end) : p.current ? monthIndex(today) : null;
  if (start === null || end === null || end < start) return null;
  return [start, end];
}

export interface EmploymentOverlap {
  a: string;
  b: string;
  /** Calendar months both periods touch (boundary months may be partial). */
  months: number;
}

/** Pairs of periods that share at least one calendar month. Periods with an unknown start or end are listed
 * separately as `undated`, never assumed not to overlap. */
export function employmentOverlaps(periods: EmploymentPeriod[], today: string): { overlaps: EmploymentOverlap[]; undated: string[] } {
  const dated: { id: string; r: [number, number] }[] = [];
  const undated: string[] = [];
  for (const p of periods) {
    const r = monthRange(p, today);
    if (r) dated.push({ id: p.id, r });
    else undated.push(p.id);
  }
  const overlaps: EmploymentOverlap[] = [];
  for (let i = 0; i < dated.length; i++)
    for (let j = i + 1; j < dated.length; j++) {
      const lo = Math.max(dated[i].r[0], dated[j].r[0]);
      const hi = Math.min(dated[i].r[1], dated[j].r[1]);
      if (hi >= lo) overlaps.push({ a: dated[i].id, b: dated[j].id, months: hi - lo + 1 });
    }
  return { overlaps, undated };
}

// ---------- certified hours ----------

/** Adds decimal strings exactly (no floating-point drift): scales to the longest fraction, sums as BigInt. */
function addDecimals(values: string[]): string {
  const clean = values.map((v) => v.trim());
  const scale = Math.max(0, ...clean.map((v) => (v.split(".")[1] ?? "").length));
  const total = clean.reduce((acc, v) => {
    const [int, frac = ""] = v.split(".");
    return acc + BigInt(int + frac.padEnd(scale, "0"));
  }, 0n);
  if (scale === 0) return total.toString();
  const s = total.toString().padStart(scale + 1, "0");
  return `${s.slice(0, -scale)}.${s.slice(-scale)}`.replace(/\.?0+$/, "");
}

export interface CertifiedHoursSummary {
  /** Periods with a certificate figure recorded. */
  certified: number;
  /** Periods with no certificate figure: unknown, never zero. */
  notRecorded: number;
  /** Totals per unit, only where no two certified periods of that unit overlap in time. */
  totals: { unit: string; amount: string }[];
  /** Units whose figures are not added up, with the reason. */
  notAdded: { unit: string; reason: string }[];
}

/** Certified figures are added only within one unit and only when the certified periods do not overlap: two
 * certificates for concurrent roles may describe the same hours, so their sum could double count. */
export function certifiedHoursSummary(periods: EmploymentPeriod[], today: string): CertifiedHoursSummary {
  const withCert = periods.filter((p) => p.certifiedHours && isAmount(p.certifiedHours.amount));
  const byUnit = new Map<string, EmploymentPeriod[]>();
  for (const p of withCert) byUnit.set(p.certifiedHours!.unit, [...(byUnit.get(p.certifiedHours!.unit) ?? []), p]);
  const totals: CertifiedHoursSummary["totals"] = [];
  const notAdded: CertifiedHoursSummary["notAdded"] = [];
  for (const [unit, ps] of byUnit) {
    if (unit === "other") {
      notAdded.push({ unit, reason: "Figures in an unspecified unit are shown per role and not added up." });
      continue;
    }
    const { overlaps, undated } = employmentOverlaps(ps, today);
    if (overlaps.length) notAdded.push({ unit, reason: "Some certified roles overlap in time; adding them could count the same time twice." });
    else if (undated.length && ps.length > 1) notAdded.push({ unit, reason: "Some certified roles have no complete dates, so an overlap cannot be ruled out." });
    else totals.push({ unit, amount: addDecimals(ps.map((p) => p.certifiedHours!.amount)) });
  }
  return { certified: withCert.length, notRecorded: periods.length - withCert.length, totals, notAdded };
}

// ---------- course credits ----------

export interface CreditTotals {
  /** Sum per credit system as recorded (e.g. "Egyptian credit hours"); systems are never mixed or converted. */
  bySystem: { system: string; amount: string; courses: number }[];
  /** Courses with no credits recorded (unknown, not zero). */
  withoutCredits: number;
  /** Courses whose credit amount is not a plain number (kept as text, not added). */
  unparsed: number;
}

export function creditTotals(courses: CourseRecord[]): CreditTotals {
  const groups = new Map<string, { label: string; amounts: string[] }>();
  let withoutCredits = 0;
  let unparsed = 0;
  for (const c of courses) {
    if (!c.credits) {
      withoutCredits++;
      continue;
    }
    const amount = c.credits.amount.trim();
    if (!isAmount(amount)) {
      unparsed++;
      continue;
    }
    const key = c.credits.system.trim().toLowerCase();
    const g = groups.get(key) ?? { label: c.credits.system.trim(), amounts: [] };
    g.amounts.push(amount);
    groups.set(key, g);
  }
  return {
    bySystem: [...groups.values()].map((g) => ({ system: g.label, amount: addDecimals(g.amounts), courses: g.amounts.length })),
    withoutCredits,
    unparsed,
  };
}
