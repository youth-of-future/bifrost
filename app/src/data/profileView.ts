// AP-09.1D profile pages: pure view helpers for the one-page programme, scholarship and country profiles.
// Presentation only: every value is a stated class or "Not captured"; nothing here is a verdict about eligibility,
// funding, admission or immigration, and no time is derived (deadline times come exactly as published).
import type { CountryFact, CountryProfile, CountryTopic, DeadlineEvent, FundingLink, Programme, ResearchCountrySummary, Scholarship, CatalogueScholarship } from "../types/explorer";
import type { PlannerData, ShortlistEntry, ApplicationRecord } from "../planner/types";
import { COVERAGE_LABEL, COVERAGE_ORDER, daysBetween } from "./catalogue";
import type { CoverageKey } from "./catalogue";
import { OBLIGATION_LABEL, compareEvents, obligationOf, relativeDays, timeStatus } from "./deadlines";
import { formatIsoDate } from "./dates";
import {
  ENGLISH_ROUTE_LABEL,
  LIVING_SUPPORT_LABEL,
  NOT_CAPTURED,
  ROUTE_LABEL,
  RESEARCH_STATUS_LABEL,
  SCHOLARSHIP_CATEGORY_LABEL,
  englishRouteValue,
  ieltsOverallMinimum,
  tuitionFacts,
  tuitionValue,
} from "./insights";
import { LEGAL_STATUS_LABEL } from "./research";

export const NOT_CAPTURED_TEXT = "Not captured";

// ---------- sections and the old ?tab= deep links ----------

export type ProfileKind = "programme" | "scholarship" | "country";

/** Old profile tab values (AP-09.1 and earlier) and the section each now lands on. Every value that was ever a tab
 * keeps working as a deep link; an unknown value lands at the top of the page. */
export const TAB_SECTION: Record<ProfileKind, Record<string, string>> = {
  programme: {
    overview: "overview",
    academic: "academic",
    english: "english",
    fees: "costs",
    funding: "funding",
    application: "dates",
    relevance: "sports",
    research: "research",
    evidence: "sources",
    workspace: "my-plan",
  },
  scholarship: {
    overview: "overview",
    eligibility: "eligibility",
    programmes: "programmes",
    deadlines: "dates",
    research: "research",
    evidence: "sources",
    workspace: "my-plan",
  },
  country: {
    overview: "country-overview",
    research: "country-research",
    sources: "country-sources",
  },
};

/** The section anchor for an old `?tab=` value, or null when it names none (or the top of the page). */
export function sectionForTab(kind: ProfileKind, tab: string | null | undefined): string | null {
  if (!tab) return null;
  const id = TAB_SECTION[kind][tab] ?? null;
  return id === "overview" || id === "country-overview" ? null : id;
}

// ---------- key facts ----------

export type KeyFactTone = "stated" | "unknown" | "caution";

/** One cell of the key-facts strip: a label, the stated value (or "Not captured"), short details, and the section
 * that holds the evidence. `warn` lines are conditions that must stay visible (conflicts, ambiguous zones). */
export interface KeyFact {
  key: string;
  label: string;
  value: string;
  detail: string[];
  tone: KeyFactTone;
  section: string;
  warn?: string[];
}

const unknown = (key: string, label: string, section: string, detail: string[] = []): KeyFact => ({
  key,
  label,
  value: NOT_CAPTURED_TEXT,
  detail,
  tone: "unknown",
  section,
});

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The first published event on or after `today`, in calendar order. */
export function nextUpcomingEvent(events: DeadlineEvent[], today: string): DeadlineEvent | null {
  return events.filter((e) => e.localDate >= today).sort(compareEvents)[0] ?? null;
}

/** The published time exactly as stated, or the date-only wording. Never a derived time. */
export function publishedTimeText(e: DeadlineEvent): string {
  return e.dateOnly || !e.localTime ? "No closing time published" : `${e.localTime} ${e.timeZone ?? "(zone not stated)"}`;
}

export function deadlineKeyFact(events: DeadlineEvent[], today: string, section = "dates"): KeyFact {
  const label = "Next deadline";
  if (events.length === 0) return unknown("deadline", label, section);
  const next = nextUpcomingEvent(events, today);
  if (!next) {
    const last = [...events].sort(compareEvents).at(-1)!;
    return { key: "deadline", label, value: "No upcoming date captured", detail: [`Last published: ${formatIsoDate(last.localDate)} (passed)`], tone: "unknown", section };
  }
  const warn: string[] = [];
  if (next.conflict) warn.push("Official sources conflict");
  if (timeStatus(next) === "ambiguous-zone") warn.push("Time zone ambiguous; read the time as published");
  return {
    key: "deadline",
    label,
    value: formatIsoDate(next.localDate),
    detail: [publishedTimeText(next), relativeDays(daysBetween(today, next.localDate)), OBLIGATION_LABEL[obligationOf(next)] ?? obligationOf(next)],
    tone: warn.length ? "caution" : "stated",
    section,
    warn: warn.length ? warn : undefined,
  };
}

const coverageKey = (c: string): CoverageKey => ((COVERAGE_ORDER as readonly string[]).includes(c) ? (c as CoverageKey) : "unknown");

/** Distinct coverage words of the linked routes, most to least funding, "not stated" last. */
export function coverageWords(links: FundingLink[]): string[] {
  const keys = new Set(links.map((l) => coverageKey(l.coverage)));
  return COVERAGE_ORDER.filter((k) => keys.has(k)).map((k) => COVERAGE_LABEL[k]);
}

function fundingKeyFact(p: Programme, links: FundingLink[]): KeyFact {
  const label = "Funding routes";
  if (links.length > 0) {
    const words = coverageWords(links);
    const separate = links.some((l) => l.applicationRoute === "separate-application");
    return {
      key: "funding",
      label,
      value: words.slice(0, 2).join("; ") + (words.length > 2 ? ` and ${words.length - 2} more` : ""),
      detail: [plural(links.length, "linked route"), ...(separate ? [ROUTE_LABEL["separate-application"]] : [])],
      tone: "stated",
      section: "funding",
    };
  }
  if (p.scholarships.length > 0)
    return { key: "funding", label, value: "Route recorded", detail: [plural(p.scholarships.length, "route"), "Coverage words in Funding"], tone: "stated", section: "funding" };
  return { key: "funding", label, value: "No linked route recorded", detail: ["Not proof that none exists"], tone: "unknown", section: "funding" };
}

const trimScore = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

function englishKeyFact(p: Programme): KeyFact {
  const label = "English";
  const tests = p.english?.tests ?? [];
  const alternatives = p.english?.alternatives ?? [];
  const detail: string[] = [];
  if (tests.length) detail.push(`${plural(tests.length, "test")} accepted`);
  if (alternatives.length) detail.push(alternatives.length === 1 ? "1 alternative route (conditions apply)" : `${alternatives.length} alternative routes (conditions apply)`);
  const ielts = ieltsOverallMinimum(p);
  if (ielts !== null) return { key: "english", label, value: `IELTS ${trimScore(ielts)} overall`, detail, tone: "stated", section: "english" };
  if (tests.length) {
    const t = tests[0];
    return { key: "english", label, value: t.overall ? `${t.exam} ${t.overall}` : t.exam, detail, tone: "stated", section: "english" };
  }
  const route = englishRouteValue(p);
  if (route === NOT_CAPTURED) return unknown("english", label, "english");
  return { key: "english", label, value: ENGLISH_ROUTE_LABEL[route], detail, tone: "stated", section: "english" };
}

/** "11,904" or "45,934.20": the figure as published, with its own decimals; never rounded into another value. */
export function formatStatedAmount(amount: string | number): string {
  const s = String(amount).trim();
  const n = Number(s);
  if (s === "" || Number.isNaN(n)) return s;
  const decimals = /\.(\d+)$/.exec(s)?.[1].length ?? 0;
  return n.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const amountText = (amount: string, currency: string | null, unit: string | null) =>
  `${currency ? `${currency} ` : ""}${formatStatedAmount(amount)}${unit ? ` ${unit}` : ""}`;

function tuitionKeyFact(p: Programme): KeyFact {
  const label = "Tuition";
  const c = p.costs;
  if (c && c.tuitionYear !== null && c.tuitionYear > 0)
    return {
      key: "tuition",
      label,
      value: `${c.currency ?? "Currency not stated"} ${c.tuitionYear.toLocaleString("en-GB", { maximumFractionDigits: 2 })} per year`,
      detail: c.tuitionModel ? [c.tuitionModel] : [],
      tone: "stated",
      section: "costs",
    };
  const stated = tuitionFacts(p).filter((f) => !f.previousCycle && f.amount !== null && Number(f.amount) > 0);
  if (stated.length) {
    const f = stated[0];
    return {
      key: "tuition",
      label,
      value: amountText(f.amount!, f.currency, f.unit),
      detail: [...(f.appliesTo ? [f.appliesTo] : []), ...(stated.length > 1 ? [`${stated.length} amounts stated`] : [])],
      tone: "stated",
      section: "costs",
    };
  }
  const v = tuitionValue(p);
  if (v === "no-tuition") return { key: "tuition", label, value: "No tuition stated", detail: ["For the applicant group in the source"], tone: "stated", section: "costs" };
  if (v === "text-only") return { key: "tuition", label, value: "Described without an amount", detail: [], tone: "stated", section: "costs" };
  return unknown("tuition", label, "costs");
}

function durationKeyFact(p: Programme): KeyFact {
  if (!p.duration) return unknown("duration", "Duration", "overview");
  const detail = [/month/i.test(p.duration.text) ? null : `${p.duration.months} months`, p.duration.verified ? null : "Unconfirmed"].filter((x): x is string => !!x);
  return { key: "duration", label: "Duration", value: p.duration.text, detail, tone: "stated", section: "overview" };
}

/** The programme key-facts strip: funding coverage words, next deadline, English, tuition, duration, research depth. */
export function programmeKeyFacts(p: Programme, links: FundingLink[], events: DeadlineEvent[], today: string, areas: { captured: number; total: number }): KeyFact[] {
  return [
    fundingKeyFact(p, links),
    deadlineKeyFact(events, today),
    englishKeyFact(p),
    tuitionKeyFact(p),
    durationKeyFact(p),
    {
      key: "research",
      label: "Research depth",
      value: p.verification.researchStatus === "assessed" ? "Researched in depth" : "Catalogue entry",
      detail: [`${areas.captured} of ${areas.total} information areas captured`],
      tone: "stated",
      section: "sources",
    },
  ];
}

/** The first clause of a published allowance ("HUF 43,700 per month (about EUR 110), 12 months a year; stopped if …").
 * The full wording, conditions included, stays in "What it covers"; the strip then flags that conditions apply. */
export function allowanceHead(text: string | null | undefined): string | null {
  if (!text) return null;
  const i = text.indexOf(";");
  return i > 0 ? text.slice(0, i).trim() : text;
}

/** The scholarship key-facts strip: funding category, living support, next deadline, linked programmes, application
 * method and verification. "Described as fully funded" stays the source's description, never "funded". */
export function scholarshipKeyFacts(s: CatalogueScholarship, links: FundingLink[], events: DeadlineEvent[], today: string): KeyFact[] {
  const benefits = s.benefits ?? [];
  const living = benefits.find((b) => b.livingAllowance) ?? benefits[0];
  const routes = [...new Set(links.map((l) => l.applicationRoute || "unknown"))];
  return [
    {
      key: "category",
      label: "Funding category",
      value: SCHOLARSHIP_CATEGORY_LABEL[s.fundingCategory] ?? s.fundingCategory,
      detail: [],
      tone: s.fundingCategory === "unknown" || !s.fundingCategory ? "unknown" : "stated",
      section: "overview",
    },
    living
      ? {
          key: "living",
          label: "Living support",
          value: allowanceHead(living.livingAllowance) ?? LIVING_SUPPORT_LABEL[living.livingSupport] ?? living.livingSupport,
          detail: living.livingAllowance && living.livingSupport === "fixed-allowance" ? ["Fixed allowance as stated; not assessed as covering all costs"] : [],
          ...(allowanceHead(living.livingAllowance) !== living.livingAllowance ? { warn: ["Conditions apply: see What it covers"] } : {}),
          tone: living.livingAllowance || living.livingSupport === "none" ? "stated" : "unknown",
          section: "overview",
        }
      : unknown("living", "Living support", "overview"),
    deadlineKeyFact(events, today),
    links.length
      ? { key: "programmes", label: "Linked programmes", value: `${links.length} in this catalogue`, detail: coverageWords(links).slice(0, 2), tone: "stated", section: "programmes" }
      : { key: "programmes", label: "Linked programmes", value: "None linked", detail: ["May apply to programmes outside this catalogue"], tone: "unknown", section: "programmes" },
    routes.length
      ? {
          key: "route",
          label: "How to apply",
          value: ROUTE_LABEL[routes[0]] ?? routes[0],
          detail: routes.length > 1 ? [`${routes.length - 1} other method${routes.length > 2 ? "s" : ""} on linked routes`] : [],
          tone: routes[0] === "unknown" ? "unknown" : "stated",
          section: "programmes",
        }
      : unknown("route", "How to apply", "apply"),
    {
      key: "verification",
      label: "Verification",
      value: RESEARCH_STATUS_LABEL[s.verificationStatus] ?? s.verificationStatus,
      detail: [],
      tone: "stated",
      section: "sources",
    },
  ];
}

// ---------- country key facts ----------

/** Distinct stated amounts of some statements, grouped by currency and unit; never merged, averaged or converted. */
export function statedAmounts(facts: CountryFact[], max = 2): { values: string[]; more: number } {
  const seen: string[] = [];
  for (const f of facts) {
    if (!f.amount || f.amount.trim() === "") continue;
    const t = amountText(f.amount, f.currency, f.unit);
    if (!seen.includes(t)) seen.push(t);
  }
  return { values: seen.slice(0, max), more: Math.max(0, seen.length - max) };
}

const latestCheck = (facts: CountryFact[]) =>
  facts
    .map((f) => f.verifiedOn)
    .filter((d): d is string => !!d)
    .sort()
    .at(-1) ?? null;

function topicFact(key: string, label: string, section: string, facts: CountryFact[], withAmounts: boolean): KeyFact {
  // an empty topic has no section of its own; "At a glance" carries the research-gap note
  if (facts.length === 0) return unknown(key, label, "country-overview", ["Research gap, not “none”"]);
  // one stated amount in the cell; any other distinct amounts are counted, never merged or averaged into it
  const amounts = withAmounts ? statedAmounts(facts, 1) : { values: [], more: 0 };
  const checked = latestCheck(facts);
  const count = plural(facts.length, "statement");
  return {
    key,
    label,
    value: amounts.values.length ? amounts.values[0] : `${count} recorded`,
    detail: [
      ...(amounts.values.length ? [count] : []),
      ...(amounts.more ? [`${plural(amounts.more, "other amount")} stated`] : []),
      ...(checked ? [`Checked ${formatIsoDate(checked)}`] : []),
    ],
    tone: "stated",
    section,
  };
}

/** The country key-facts strip: currency, tuition, living costs, proof of funds, study visa, work during study, routes
 * after graduation and the legal standing of the rules recorded. Counts and stated amounts only, with check dates. */
export function countryKeyFacts(profile: CountryProfile | null, research: ResearchCountrySummary | null): KeyFact[] {
  const t = (topic: CountryTopic) => profile?.topics[topic] ?? [];
  const all = Object.values(profile?.topics ?? {}).flat();
  const currencies = [...new Set(all.map((f) => f.currency).filter((c): c is string => !!c))];
  const legal = Object.entries(research?.legalStatusCounts ?? {}).filter(([, n]) => n > 0);
  const lastChecked = [profile?.verifiedRange?.[1], research?.verifiedOn].filter((d): d is string => !!d).sort().at(-1) ?? null;
  const after = [...t("postStudy"), ...t("skilled"), ...t("residence")];
  const facts: KeyFact[] = [
    currencies.length
      ? { key: "currency", label: "Currency", value: currencies.slice(0, 2).join(", "), detail: ["As recorded in the statements"], tone: "stated", section: "topic-costs" }
      : unknown("currency", "Currency", "country-overview"),
    topicFact("tuition", "Tuition (as stated)", "topic-costs", t("costs").filter((f) => f.attribute.startsWith("tuition")), true),
    topicFact("living", "Living costs", "topic-costs", t("costs").filter((f) => f.attribute === "living_costs"), true),
    topicFact("funds", "Proof of funds", "topic-funds", t("funds"), true),
    topicFact("visa", "Student visa", "topic-visa", t("visa"), false),
    topicFact("work", "Work during study", "topic-work", t("work"), false),
    after.length === 0 && (research?.counts.routes ?? 0) > 0
      ? // no catalogue statements, but the immigration and work research records routes: point there (a count, not a verdict)
        {
          key: "after",
          label: "After graduation",
          value: `${plural(research?.counts.routes ?? 0, "route")} researched`,
          detail: ["In the immigration and work research", ...(research?.verifiedOn ? [`Checked ${formatIsoDate(research.verifiedOn)}`] : [])],
          tone: "stated",
          section: "country-research",
        }
      : topicFact("after", "After graduation", after.length ? (t("postStudy").length ? "topic-postStudy" : t("skilled").length ? "topic-skilled" : "topic-residence") : "country-overview", after, false),
    legal.length
      ? {
          key: "legal",
          label: "Rules recorded",
          value: legal.map(([k, n]) => `${n} ${(LEGAL_STATUS_LABEL[k] ?? k).toLowerCase()}`).slice(0, 2).join(" · "),
          detail: [...legal.slice(2).map(([k, n]) => `${n} ${(LEGAL_STATUS_LABEL[k] ?? k).toLowerCase()}`), ...(lastChecked ? [`Checked ${formatIsoDate(lastChecked)}`] : [])],
          tone: legal.some(([k]) => k === "conflicting" || k === "unresolved") ? "caution" : "stated",
          section: "country-research",
          warn: legal.some(([k]) => k === "conflicting") ? ["Some sources conflict"] : undefined,
        }
      : lastChecked
        ? { key: "legal", label: "Last checked", value: formatIsoDate(lastChecked), detail: [], tone: "stated", section: "country-sources" }
        : unknown("legal", "Rules recorded", "country-overview"),
  ];
  // nothing captured in the catalogue: one "Not captured" cell instead of six, then what the research records
  if (all.length === 0)
    return [unknown("statements", "Costs, visa and work", "country-overview", ["No catalogue statements yet; research gap, not “none”"]), ...facts.slice(-2)];
  return facts;
}

// ---------- funding routes ----------

const money = (amount: number | null, currency: string | null) => (amount === null ? null : `${currency ?? ""} ${amount.toLocaleString("en-GB")}`.trim());

/** Amounts a nested route states, in words. An unrecorded amount reads "not stated", never 0. */
export function routeAmounts(s: Scholarship): string[] {
  const out: string[] = [];
  const tuition = money(s.tuitionAmount, s.tuitionCurrency) ?? (s.tuitionCoveragePercent !== null ? `${s.tuitionCoveragePercent}% of tuition` : null);
  out.push(tuition ? `Tuition: ${tuition}` : "Tuition amount not stated");
  if (s.livingAllowanceAmount !== null) out.push(`Living: ${money(s.livingAllowanceAmount, s.livingAllowanceCurrency)}${s.livingAllowanceFrequency ? ` ${s.livingAllowanceFrequency}` : ""}`);
  return out;
}

// ---------- the visitor's own plan (local planner only) ----------

export interface PlanRecord {
  shortlist: ShortlistEntry | null;
  applications: ApplicationRecord[];
  readinessCount: number;
  assessmentCount: number;
  hasRecord: boolean;
}

/** What the visitor has saved about one programme or scheme in this browser. Read only from the local planner. */
export function planRecord(id: string, data: PlannerData): PlanRecord {
  const shortlist = data.shortlist.find((s) => s.opportunityId === id) ?? null;
  const applications = data.applications.filter((a) => a.opportunityId === id);
  const readinessCount = data.readiness.filter((r) => r.opportunityId === id && r.applicationId === null).length;
  const assessmentCount = data.assessments.filter((a) => a.opportunityId === id && a.applicationId === null).length;
  return { shortlist, applications, readinessCount, assessmentCount, hasRecord: !!shortlist || applications.length > 0 || readinessCount > 0 || assessmentCount > 0 };
}
