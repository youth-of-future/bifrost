// AP-08 country intelligence: derived views over the public catalogue and the schema 1.4 `countryProfiles`. Facts
// come only from verified immigration-route and country-study-context records, word for word, with their sources and
// dates. Programmes with study locations in several countries (consortia, joint degrees) are never assigned to one
// country: they are listed separately as multi-country. Nothing here ranks countries or implies a guarantee of a
// job, residence or citizenship.
import type { CountryFact, CountryProfile, CountryTopic, ExplorerDataset, Programme } from "../types/explorer";
import { countrySortKey, isMultiCountryProgramme, parseCountryLabel } from "./countries";
import { sportsRelevanceValue } from "./sports";

export const COUNTRY_TOPIC_ORDER: CountryTopic[] = ["costs", "funds", "visa", "procedure", "admission", "work", "postStudy", "skilled", "residence", "funding", "policy"];
export const COUNTRY_TOPIC_LABEL: Record<CountryTopic, string> = {
  costs: "Tuition and living costs",
  funds: "Proof of funds",
  visa: "Visa, residence permit and insurance",
  procedure: "Procedures, documents and dates",
  admission: "Admission, language and degree recognition",
  work: "Work rights during study",
  postStudy: "Post-study options",
  skilled: "Skilled-work routes",
  residence: "Long-term residence",
  funding: "Country-level funding notes",
  policy: "Policy changes and open questions",
};
/** Topics the brief expects for every country; a missing one is shown as a research gap. */
export const CORE_TOPICS: CountryTopic[] = ["costs", "funds", "visa", "work", "postStudy", "skilled", "residence"];

/** Facts verified more than this many days before the catalogue snapshot are flagged for re-checking. */
export const STALE_AFTER_DAYS = 120;

export interface CountrySummary {
  name: string;
  profile: CountryProfile | null;
  singleCountry: Programme[];
  multiCountry: Programme[];
  scholarshipIds: string[];
  /** Universities of the single-country programmes, alphabetical, with their programme counts. */
  institutions: [string, number][];
  teachingLanguages: TeachingLanguageGroups;
  sportsRelevant: number;
  factCount: number;
  missingCore: CountryTopic[];
}

const isCountry = (label: string) => parseCountryLabel(label).kind === "country" && !parseCountryLabel(label).raw.toLowerCase().includes("unconfirmed");

function countryOf(label: string): string | null {
  const p = parseCountryLabel(label);
  return p.kind === "country" ? p.name : null;
}

export function countrySummaries(data: ExplorerDataset): CountrySummary[] {
  const profiles = new Map((data.countryProfiles ?? []).map((c) => [c.name, c]));
  const names = new Set<string>(profiles.keys());
  data.programmes.forEach((p) => p.countries.filter(isCountry).forEach((c) => names.add(countryOf(c)!)));
  (data.scholarships ?? []).forEach((s) => s.country && isCountry(s.country) && names.add(countryOf(s.country)!));
  return [...names]
    .sort((a, b) => countrySortKey(a).localeCompare(countrySortKey(b)))
    .map((name) => summaryFor(data, name, profiles.get(name) ?? null));
}

export function summaryFor(data: ExplorerDataset, name: string, profile: CountryProfile | null): CountrySummary {
  const inCountry = (p: Programme) => p.countries.some((c) => countryOf(c) === name) || p.mobility.some((m) => m.country === name);
  const single = data.programmes.filter((p) => p.countries.length === 1 && countryOf(p.countries[0]) === name && !isMultiCountryProgramme(p));
  const multi = data.programmes.filter((p) => !single.includes(p) && inCountry(p) && isMultiCountryProgramme(p));
  const inst = new Map<string, number>();
  single.forEach((p) => p.institution && inst.set(p.institution, (inst.get(p.institution) ?? 0) + 1));
  const facts = profile ? Object.values(profile.topics).reduce((n, f) => n + (f?.length ?? 0), 0) : 0;
  return {
    name,
    profile,
    singleCountry: single,
    multiCountry: multi,
    scholarshipIds: (data.scholarships ?? []).filter((s) => s.country && countryOf(s.country) === name).map((s) => s.id),
    institutions: [...inst.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    teachingLanguages: groupTeachingLanguages(single),
    sportsRelevant: single.filter((p) => ["dedicated", "technical-pathway"].includes(sportsRelevanceValue(p))).length,
    factCount: facts,
    missingCore: CORE_TOPICS.filter((t) => !(profile?.topics[t]?.length ?? 0)),
  };
}

export interface TeachingLanguageGroups {
  /** Values recorded as exactly one language name ("English", "Spanish"), grouped and counted. */
  exact: [string, number][];
  /** Every other recorded wording, kept verbatim (qualifiers, sources, mixed languages, "not verified"). */
  recorded: [string, number][];
  /** Programmes with no teaching-language value. */
  notCaptured: number;
}

const SINGLE_LANGUAGE = /^[A-Za-z]+$/;

/** AP-07.1: group teaching languages only where the recorded value is exactly a single language name. Qualified or
 * mixed wordings ("English (per snippet)", "German and English", "not verified") are never folded into a language:
 * they stay as recorded, so nothing about the language of instruction is inferred. */
export function groupTeachingLanguages(programmes: Programme[]): TeachingLanguageGroups {
  const exact = new Map<string, number>();
  const recorded = new Map<string, number>();
  let notCaptured = 0;
  for (const p of programmes) {
    const v = p.teachingLanguage?.trim();
    if (!v) notCaptured += 1;
    else {
      const target = SINGLE_LANGUAGE.test(v) ? exact : recorded;
      target.set(v, (target.get(v) ?? 0) + 1);
    }
  }
  const order = (a: [string, number], b: [string, number]) => b[1] - a[1] || a[0].localeCompare(b[0]);
  return { exact: [...exact.entries()].sort(order), recorded: [...recorded.entries()].sort(order), notCaptured };
}

export function isStale(f: CountryFact, snapshotDate: string): boolean {
  if (!f.verifiedOn) return true;
  const days = (Date.parse(snapshotDate) - Date.parse(f.verifiedOn)) / 86400000;
  return Number.isFinite(days) && days > STALE_AFTER_DAYS;
}

export interface CountryCounts {
  /** Country cards shown: every country named by a programme, a scholarship or a country record. */
  cards: number;
  /** Cards that are a programme location (single-country or a stop of a multi-country programme). */
  studyDestinations: number;
  /** Cards referenced only by scholarships or country records, with no programme located there. */
  referenceOnly: string[];
  /** Cards with a country record (schema 1.4 countryProfiles), with or without verified facts. */
  profiles: number;
  /** Cards with at least one verified country fact. */
  withFacts: number;
  /** Programmes spanning several countries, by the shared definition; never assigned to one country. */
  multiCountryProgrammes: number;
}

/** AP-07.1: every country figure on the Countries page from one place, with explicit denominators. */
export function countryCounts(data: ExplorerDataset, summaries: CountrySummary[]): CountryCounts {
  const located = (s: CountrySummary) => s.singleCountry.length > 0 || s.multiCountry.length > 0;
  return {
    cards: summaries.length,
    studyDestinations: summaries.filter(located).length,
    referenceOnly: summaries.filter((s) => !located(s)).map((s) => s.name),
    profiles: summaries.filter((s) => s.profile).length,
    withFacts: summaries.filter((s) => s.factCount > 0).length,
    multiCountryProgrammes: data.programmes.filter(isMultiCountryProgramme).length,
  };
}
