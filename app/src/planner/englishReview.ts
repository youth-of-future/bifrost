// Private, applicant-specific English review (AP-07/08 brief section 5). It compares the visitor's own recorded
// English evidence (tests with scores, MOI certificates, English-medium degrees) with the programme's STRUCTURED
// requirement only: accepted tests with stated scores, and alternative routes as captured. It never reads free text,
// degree titles or the programme's prose, and never decides that an English-medium degree is an exemption.
// The result lives only on screen; nothing is written to the catalogue.
import type { EnglishTest, Programme } from "../types/explorer";
import type { EnglishEvidence } from "./types";

export type EnglishOutcome = "appears-sufficient" | "individual-review" | "additional-evidence" | "insufficient-information";

export const ENGLISH_OUTCOME_LABEL: Record<EnglishOutcome, string> = {
  "appears-sufficient": "Appears sufficient under the documented rules",
  "individual-review": "Conditional waiver or individual review required",
  "additional-evidence": "Additional evidence required",
  "insufficient-information": "Insufficient information to assess",
};

export interface EnglishReview {
  outcome: EnglishOutcome;
  /** Plain-language reasons, each naming the record or rule it rests on. */
  reasons: string[];
  /** Things the user still has to check themselves (date rules, conditions, scholarship-specific rules). */
  checks: string[];
}

const num = (s: string | null | undefined) => {
  const n = s ? Number.parseFloat(s) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Does a recorded test type correspond to a listed exam? "variant" = same test family, variant not named. */
function family(exam: string, userType: string): "exact" | "variant" | null {
  const e = exam.toLowerCase();
  const u = userType.toLowerCase();
  if (u.startsWith("ielts")) {
    if (!e.includes("ielts")) return null;
    if (u.includes("general")) return e.includes("general") ? "exact" : null;
    return e.includes("academic") ? "exact" : e.includes("general") ? null : "variant";
  }
  if (u.startsWith("toefl")) return e.includes("toefl") ? (e.includes("ibt") && !/before|earlier|after|new scale|from 21/.test(e) ? "exact" : "variant") : null;
  if (u.startsWith("pte")) return e.includes("pte") ? "exact" : null;
  if (u.startsWith("cambridge")) {
    if (!e.includes("cambridge")) return null;
    const level = u.includes("c2") ? "c2" : u.includes("c1") ? "c1" : null;
    return level && e.includes(level) ? "exact" : "variant";
  }
  if (u.startsWith("duolingo")) return e.includes("duolingo") ? "exact" : null;
  return null;
}

function componentShortfalls(t: EnglishTest, ev: EnglishEvidence): string[] {
  return Object.entries(t.components ?? {})
    .filter(([k, v]) => {
      const need = num(v);
      if (need === null) return false;
      const got = num((ev.scores as unknown as Record<string, string | null> | null)?.[k]);
      return got === null || got < need;
    })
    .map(([k]) => k);
}

export function englishReview(p: Programme, evidence: EnglishEvidence[], today: string): EnglishReview {
  const tests = p.english?.tests ?? [];
  const alts = p.english?.alternatives ?? [];
  const checks: string[] = [];
  if (tests.length + alts.length === 0) {
    return {
      outcome: "insufficient-information",
      reasons: [
        (p.facts?.english?.length ?? 0) > 0
          ? "The catalogue holds this programme's English requirement as text only, so it cannot be compared with your records automatically. Read the requirement in full and record your own assessment."
          : "The catalogue has not captured this programme's English requirement.",
      ],
      checks,
    };
  }
  if (evidence.length === 0)
    return { outcome: "insufficient-information", reasons: ["No English evidence is recorded in your planner (Documents → English evidence)."], checks };

  const reasons: string[] = [];
  const completed = evidence.filter((e) => e.kind === "test-completed" && e.testType);
  let bestShortfall: string | null = null;
  let variantMatch: string | null = null;
  for (const ev of completed) {
    const have = num(ev.scores?.overall);
    const expired = ev.validUntil !== null && ev.validUntil < today;
    for (const t of tests) {
      const match = family(t.exam, ev.testType!);
      if (!match) continue;
      const need = num(t.overall);
      if (have === null) {
        reasons.push(`Your ${ev.testType} record has no overall score, so it cannot be compared with ${t.exam}.`);
        continue;
      }
      if (need === null) {
        reasons.push(`${t.exam} is accepted, but no overall score is captured for it, so your ${ev.testType} result cannot be compared.`);
        continue;
      }
      const short = componentShortfalls(t, ev);
      if (have < need || short.length) {
        bestShortfall ??= `Your ${ev.testType} result (overall ${have}${short.length ? `; below or not recorded for ${short.join(", ")}` : ""}) does not meet the stated ${t.exam} minimum of ${need}${t.components ? " with its component minimums" : ""}.`;
        continue;
      }
      if (expired) {
        bestShortfall ??= `Your ${ev.testType} meets the stated ${t.exam} minimum, but your record says it was valid until ${ev.validUntil}.`;
        continue;
      }
      if (t.dateRule) checks.push(`Test-date rule for ${t.exam}: “${t.dateRule}”.`);
      if (t.conditions) checks.push(`Conditions for ${t.exam}: “${t.conditions}”.`);
      if (match === "exact") {
        return {
          outcome: "appears-sufficient",
          reasons: [`Your ${ev.testType} overall ${have} meets the stated ${t.exam} minimum of ${need}${t.components ? ", including the stated component minimums" : ""}.`],
          checks: [...checks, "Scholarship or consortium rules may set a different minimum or deadline; check them separately."],
        };
      }
      variantMatch ??= `Your ${ev.testType} score meets the stated minimum for “${t.exam}”, but the source names a different or unspecified variant of the test.`;
    }
  }
  if (variantMatch) return { outcome: "individual-review", reasons: [variantMatch, ...reasons], checks };

  const moi = evidence.filter((e) => e.kind === "moi-certificate" || e.kind === "english-medium-degree");
  const route = alts.filter((a) => a.type === "medium-of-instruction" || a.type === "exemption");
  if (moi.length && route.length) {
    return {
      outcome: "individual-review",
      reasons: [
        `You recorded ${moi.map((m) => (m.kind === "moi-certificate" ? "a medium-of-instruction certificate" : "an English-medium degree")).join(" and ")}, and the programme lists ${route.length} route${route.length === 1 ? "" : "s"} with conditions. Whether your evidence meets those conditions is not decided here: an English-medium degree is never an automatic exemption.`,
        ...reasons,
      ],
      checks: route.map((r) => `Route conditions: “${r.conditions ?? "conditions not captured"}”.`),
    };
  }
  if (bestShortfall) return { outcome: "additional-evidence", reasons: [bestShortfall, ...reasons], checks };
  if (moi.length && !route.length)
    return {
      outcome: "additional-evidence",
      reasons: ["You recorded English-medium evidence, but no medium-of-instruction or exemption route is captured for this programme; a listed test result is the documented route.", ...reasons],
      checks,
    };
  const planned = evidence.filter((e) => e.kind === "test-planned" || e.kind === "test-booked");
  return {
    outcome: reasons.length ? "insufficient-information" : "additional-evidence",
    reasons: [
      ...reasons,
      planned.length
        ? `You have ${planned.length} planned or booked test${planned.length === 1 ? "" : "s"} but no completed result that matches a listed test.`
        : "None of your recorded English evidence matches a listed test or route for this programme.",
    ],
    checks,
  };
}
