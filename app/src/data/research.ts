import { useEffect, useState } from "react";

/** Research partitions (AP-09) are small JSON files loaded only when a detail view needs them, so the core catalogue
 * stays fast and no page ships all research text at once. Paths come from the core dataset (`research.detail`,
 * `researchDetail`, `researchCountries[].detail`) and are validated here: only the generator's own file pattern
 * under data/research/ is ever fetched (no arbitrary URLs, no private files). */
const PATH_RE = /^research\/(?:programmes\/PRG-\d{3}|scholarships\/SCH-\d{3}|countries\/[A-Z]{2}|research-index)\.json$/;

export type ResearchState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string; retry: () => void }
  | { status: "ready"; data: T };

const cache = new Map<string, Promise<unknown>>();

export function isResearchPath(path: string | null | undefined): path is string {
  return !!path && PATH_RE.test(path);
}

export function loadResearch<T>(path: string, base = "./data/"): Promise<T> {
  if (!isResearchPath(path)) return Promise.reject(new Error("Not a research partition path."));
  const key = base + path;
  let p = cache.get(key);
  if (!p) {
    p = fetch(key).then(async (res) => {
      if (!res.ok) throw new Error(`Could not load the research detail (HTTP ${res.status}).`);
      const data: unknown = await res.json();
      if (typeof data !== "object" || data === null || (data as { schema?: unknown }).schema !== "research-1")
        throw new Error("The research detail file has an unexpected format.");
      return data;
    });
    p.catch(() => cache.delete(key)); // a failed load can be retried
    cache.set(key, p);
  }
  return p as Promise<T>;
}

/** Test hook: forget loaded partitions. */
export function clearResearchCache() {
  cache.clear();
}

export function useResearch<T>(path: string | null | undefined): ResearchState<T> {
  // The settled result is stored with the path it belongs to; "loading" is derived during render, so the effect only
  // ever sets state from the asynchronous load (no synchronous state updates inside the effect).
  // `attempt` changes on "Try again"; a failed load is not cached, so the next attempt fetches the file again.
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ path: string; attempt: number; state: ResearchState<T> } | null>(null);
  useEffect(() => {
    if (!isResearchPath(path)) return;
    let live = true;
    const retry = () => setAttempt((n) => n + 1);
    loadResearch<T>(path).then(
      (data) => live && setSettled({ path, attempt, state: { status: "ready", data } }),
      (err: unknown) =>
        live && setSettled({ path, attempt, state: { status: "error", message: err instanceof Error ? err.message : "Could not load the research detail.", retry } }),
    );
    return () => {
      live = false;
    };
  }, [path, attempt]);
  if (!isResearchPath(path)) return { status: "idle" };
  return settled?.path === path && settled.attempt === attempt ? settled.state : { status: "loading" };
}

// ------------------------------------------------------------------ labels (plain language; never a ranking)
export const DOMAIN_LABEL: Record<string, string> = {
  requirements: "Admission requirements",
  english: "English and medium of instruction",
  curriculum: "Curriculum",
  finance: "Costs and financial scenarios",
  funding: "Funding evidence",
  research: "Research and sports environment",
  deadlines: "Deadline observations",
  countries: "Country links",
  corrections: "Corrections and conflicts",
};

export const MOI_LABEL: Record<string, string> = {
  "not-accepted-egypt": "Egyptian medium-of-instruction certificate not accepted under ordinary rules",
  "accepted-conditions": "Medium-of-instruction route published (conditions apply)",
  discretionary: "Discretionary or case-by-case",
  conditional: "Conditional alternative, scope unresolved",
  unresolved: "Not addressed, conflicting or unresolved",
  "not-applicable": "Not applicable",
};

export const GRE_LABEL: Record<string, string> = {
  required: "GRE required",
  recommended: "GRE recommended",
  optional: "GRE optional",
  "not-required": "GRE not required",
  "not-stated": "GRE not stated",
};

export const DECISION_LABEL: Record<string, string> = {
  promote: "Added to the calendar",
  linked: "Corroborates a calendar deadline",
  "matches-existing": "Same date as a calendar deadline",
  evidence: "Evidence only (not a calendar deadline)",
};

export const IDENTITY_NOTICE_LABEL: Record<string, string> = {
  "alias-unresolved": "Possible duplicate record (kept separate until confirmed)",
  "grouped-unresolved": "Grouped record: research may describe one of several variants",
};

export const LEGAL_STATUS_LABEL: Record<string, string> = {
  current: "Current law",
  "enacted-future": "Enacted, not yet in force",
  proposed: "Proposed",
  historical: "Historical",
  conflicting: "Conflicting sources",
  unresolved: "Unresolved",
};

export const FIGURE_LABEL: Record<string, string> = {
  application_fee: "Application fee",
  tuition_payable_first_year: "Tuition payable, first year",
  tuition_payable_degree: "Tuition payable, whole degree",
  mandatory_fees_degree: "Mandatory fees, whole degree",
  monthly_recurring_living: "Living costs per month",
  proof_of_funds_amount: "Proof of funds (not an expense)",
  conditional_monthly_stipend: "Stipend per month (if awarded)",
  conditional_first_year_stipend: "Stipend, first year (if awarded)",
  conditional_cash_benefits_degree: "Cash benefits, whole degree (if awarded)",
  known_upfront_tuition_liquidity: "Tuition due up front",
  known_upfront_semester_fee_liquidity: "Semester fee due up front",
  known_refundable_deposit_liquidity: "Refundable deposits (not a cost)",
  known_initial_liquidity_subtotal: "Known cash needed at the start",
  known_first_year_outflow_subtotal: "Known first-year outgoings (subtotal)",
  known_degree_outflow_subtotal: "Known whole-degree outgoings (subtotal)",
};

export function humanize(key: string): string {
  const s = key.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 40);
  }
}

export function formatAmount(amount: number | string | undefined, currency?: string): string | null {
  if (amount === undefined || amount === null || amount === "") return null;
  const n = typeof amount === "number" ? amount : Number(amount);
  const shown = Number.isFinite(n) ? n.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : String(amount);
  return `${currency ? `${currency} ` : ""}${shown}`;
}
