// Scholarship affordability scenarios (AP-07/08 brief section 10). A scenario is the visitor's own what-if: it never
// changes the catalogue, is computed in the browser, and keeps one currency (no conversion without a rate the user
// enters elsewhere). Every input carries a basis - verified catalogue figure, the user's assumption, an estimate, or
// unknown - and unknown is never treated as zero: a gap is only "complete" when nothing it depends on is unknown.
import { addDecimals, compareDecimal, isDecimal, scaleDecimal, subtractDecimal } from "./money";

export type Basis = "verified" | "assumption" | "estimate" | "unknown";
export const BASIS_LABEL: Record<Basis, string> = {
  verified: "Verified catalogue figure",
  assumption: "My assumption",
  estimate: "Estimate",
  unknown: "Unknown",
};

export type AwardStatus = "self-funded" | "potential" | "confirmed" | "paid";
export const AWARD_STATUS_LABEL: Record<AwardStatus, string> = {
  "self-funded": "Self-funded (no award)",
  potential: "Potential scholarship (not awarded)",
  confirmed: "Confirmed award (offer received)",
  paid: "Award payments received",
};

export interface Amount {
  value: string | null;
  basis: Basis;
}

export interface ScenarioInput {
  label: string;
  currency: string;
  tuition: Amount;
  tuitionPer: "year" | "semester" | "total";
  studyMonths: Amount;
  livingMonthly: Amount;
  applicationFees: Amount;
  /** Other one-time costs: visa, insurance, travel, deposits. */
  extras: Amount;
  waiverKind: "none" | "percent" | "amount";
  waiver: Amount;
  stipendMonthly: Amount;
  /** Months the stipend is paid - separate from study duration. */
  stipendMonths: Amount;
  /** One-time award components (travel or installation grants). */
  oneTimeAward: Amount;
  awardStatus: AwardStatus;
  /** Catalogue references the prefilled figures came from (claim ids), for traceability. */
  sources: string[];
}

export interface ScenarioLine {
  label: string;
  amount: string | null;
  basis: Basis;
  note?: string;
}

export interface ScenarioResult {
  errors: string[];
  costs: ScenarioLine[];
  funding: ScenarioLine[];
  costTotal: string | null;
  fundingTotal: string | null;
  /** costs - funding, only when nothing it depends on is unknown. Negative = funding exceeds the listed costs. */
  gap: string | null;
  /** The same sum over known items only, labelled as incomplete. */
  knownGap: string;
  unknowns: string[];
  assumptions: string[];
  /** Gap if the potential award does not come (equal to the cost total). */
  withoutAward: string | null;
}

const ZERO = "0.00";
const CURRENCY_RE = /^[A-Z]{3}$/;

function known(a: Amount): string | null {
  return a.basis !== "unknown" && a.value !== null && isDecimal(a.value) ? a.value : null;
}

export function emptyScenario(label = "Scenario", currency = "EUR"): ScenarioInput {
  const u: Amount = { value: null, basis: "unknown" };
  return {
    label,
    currency,
    tuition: { ...u },
    tuitionPer: "year",
    studyMonths: { ...u },
    livingMonthly: { ...u },
    applicationFees: { ...u },
    extras: { ...u },
    waiverKind: "none",
    waiver: { ...u },
    stipendMonthly: { ...u },
    stipendMonths: { ...u },
    oneTimeAward: { ...u },
    awardStatus: "potential",
    sources: [],
  };
}

export function validateScenario(s: ScenarioInput): string[] {
  const errors: string[] = [];
  if (!CURRENCY_RE.test(s.currency)) errors.push("Currency must be a three-letter code such as EUR or GBP.");
  const amounts: [string, Amount][] = [
    ["Tuition", s.tuition],
    ["Monthly living costs", s.livingMonthly],
    ["Application fees", s.applicationFees],
    ["Other one-time costs", s.extras],
    ["Waiver", s.waiver],
    ["Monthly stipend", s.stipendMonthly],
    ["One-time award", s.oneTimeAward],
  ];
  for (const [label, a] of amounts) {
    if (a.basis === "unknown" || a.value === null) continue;
    if (!isDecimal(a.value)) errors.push(`${label}: enter a number (up to 6 decimals).`);
    else if (a.value.trim().startsWith("-")) errors.push(`${label} cannot be negative.`);
  }
  for (const [label, a] of [["Study duration", s.studyMonths], ["Stipend duration", s.stipendMonths]] as const) {
    if (a.basis === "unknown" || a.value === null) continue;
    const n = Number(a.value);
    if (!/^\d+$/.test(a.value.trim()) || n < 1 || n > 120) errors.push(`${label}: whole months between 1 and 120.`);
  }
  if (s.waiverKind === "percent" && known(s.waiver) !== null && (Number(s.waiver.value) < 0 || Number(s.waiver.value) > 100)) errors.push("Waiver percentage must be between 0 and 100.");
  return errors;
}

export function computeScenario(s: ScenarioInput): ScenarioResult {
  const errors = validateScenario(s);
  const unknowns: string[] = [];
  const assumptions: string[] = [];
  const note = (label: string, a: Amount) => {
    if (a.basis === "unknown" || a.value === null) unknowns.push(label);
    else if (a.basis === "assumption" || a.basis === "estimate") assumptions.push(`${label} (${BASIS_LABEL[a.basis].toLowerCase()})`);
  };
  const empty: ScenarioResult = { errors, costs: [], funding: [], costTotal: null, fundingTotal: null, gap: null, knownGap: ZERO, unknowns, assumptions, withoutAward: null };
  if (errors.length) return empty;

  const months = known(s.studyMonths) !== null ? Number(s.studyMonths.value) : null;
  note("Study duration", s.studyMonths);

  // ---- costs
  const tuitionRaw = known(s.tuition);
  note("Tuition", s.tuition);
  let tuitionTotal: string | null = null;
  if (tuitionRaw !== null) {
    if (s.tuitionPer === "total") tuitionTotal = tuitionRaw;
    else if (months !== null) tuitionTotal = scaleDecimal(tuitionRaw, months, s.tuitionPer === "year" ? 12 : 6);
  }
  const tuitionBasis: Basis = tuitionTotal === null ? "unknown" : s.tuition.basis === "verified" && (s.tuitionPer === "total" || s.studyMonths.basis === "verified") ? "verified" : s.tuition.basis === "verified" ? "assumption" : s.tuition.basis;
  const livingRaw = known(s.livingMonthly);
  note("Monthly living costs", s.livingMonthly);
  const livingTotal = livingRaw !== null && months !== null ? scaleDecimal(livingRaw, months, 1) : null;
  const fees = known(s.applicationFees);
  note("Application fees", s.applicationFees);
  const extras = known(s.extras);
  note("Other one-time costs", s.extras);

  const costs: ScenarioLine[] = [
    { label: `Tuition (${s.tuitionPer === "total" ? "total as entered" : `per ${s.tuitionPer} × study duration`})`, amount: tuitionTotal, basis: tuitionBasis },
    { label: "Living costs (monthly × study duration)", amount: livingTotal, basis: livingTotal === null ? "unknown" : s.livingMonthly.basis },
    { label: "Application fees", amount: fees, basis: s.applicationFees.basis },
    { label: "Other one-time costs", amount: extras, basis: s.extras.basis },
  ];

  // ---- funding (none when self-funded)
  const funding: ScenarioLine[] = [];
  if (s.awardStatus !== "self-funded") {
    if (s.waiverKind !== "none") {
      note("Tuition waiver", s.waiver);
      const w = known(s.waiver);
      let waiverAmount: string | null = null;
      let capNote: string | undefined;
      if (w !== null && s.waiverKind === "amount") waiverAmount = w;
      if (w !== null && s.waiverKind === "percent" && tuitionTotal !== null) waiverAmount = scaleDecimal(tuitionTotal, Math.round(Number(w) * 10000), 1000000);
      if (waiverAmount !== null && tuitionTotal !== null && compareDecimal(waiverAmount, tuitionTotal) > 0) {
        waiverAmount = tuitionTotal;
        capNote = "capped at the tuition total";
      }
      funding.push({ label: s.waiverKind === "percent" ? `Tuition waiver (${s.waiver.value ?? "?"}% of tuition)` : "Tuition waiver (fixed amount)", amount: waiverAmount, basis: waiverAmount === null ? "unknown" : s.waiver.basis, note: capNote });
    }
    const stipend = known(s.stipendMonthly);
    const stipendMonths = known(s.stipendMonths) !== null ? Number(s.stipendMonths.value) : null;
    if (s.stipendMonthly.basis !== "unknown" || s.stipendMonths.basis !== "unknown") {
      note("Monthly stipend", s.stipendMonthly);
      note("Stipend duration", s.stipendMonths);
      funding.push({
        label: "Stipend (monthly × stipend duration)",
        amount: stipend !== null && stipendMonths !== null ? scaleDecimal(stipend, stipendMonths, 1) : null,
        basis: stipend !== null && stipendMonths !== null ? (s.stipendMonthly.basis === "verified" && s.stipendMonths.basis === "verified" ? "verified" : "assumption") : "unknown",
        note: stipendMonths !== null && months !== null && stipendMonths < months ? `paid for ${stipendMonths} of ${months} study months` : undefined,
      });
    }
    if (s.oneTimeAward.basis !== "unknown") {
      funding.push({ label: "One-time award components", amount: known(s.oneTimeAward), basis: s.oneTimeAward.basis });
    }
  }

  const sum = (lines: ScenarioLine[]) => addDecimals(lines.map((l) => l.amount ?? ZERO));
  const allKnown = (lines: ScenarioLine[]) => lines.every((l) => l.amount !== null);
  const costTotal = allKnown(costs) ? sum(costs) : null;
  const fundingTotal = allKnown(funding) ? sum(funding) : null;
  const knownGap = subtractDecimal(sum(costs), sum(funding));
  const gap = costTotal !== null && fundingTotal !== null ? subtractDecimal(costTotal, fundingTotal) : null;
  return {
    errors,
    costs,
    funding,
    costTotal,
    fundingTotal,
    gap,
    knownGap,
    unknowns,
    assumptions,
    withoutAward: s.awardStatus === "potential" ? costTotal : null,
  };
}
