import { describe, expect, it } from "vitest";
import {
  NOT_CAPTURED_TEXT,
  TAB_SECTION,
  allowanceHead,
  countryKeyFacts,
  deadlineKeyFact,
  formatStatedAmount,
  planRecord,
  programmeKeyFacts,
  publishedTimeText,
  sectionForTab,
  statedAmounts,
} from "./profileView";
import { makeDataset, makeEvent, makeLink } from "../tests/fixtures";
import { emptyPlannerData } from "../planner/types";
import { newApplication, newShortlistEntry } from "../planner/records";
import type { CountryFact, CountryProfile, ResearchCountrySummary } from "../types/explorer";

const TODAY = "2026-12-26";

describe("old ?tab= deep links", () => {
  it("maps every old programme tab to a section anchor, and overview to the top of the page", () => {
    expect(sectionForTab("programme", "application")).toBe("dates");
    expect(sectionForTab("programme", "fees")).toBe("costs");
    expect(sectionForTab("programme", "relevance")).toBe("sports");
    expect(sectionForTab("programme", "evidence")).toBe("sources");
    expect(sectionForTab("programme", "workspace")).toBe("my-plan");
    expect(sectionForTab("programme", "overview")).toBeNull();
    expect(Object.keys(TAB_SECTION.programme)).toEqual(["overview", "academic", "english", "fees", "funding", "application", "relevance", "research", "evidence", "workspace"]);
  });
  it("maps scholarship and country tabs, and ignores unknown or empty values", () => {
    expect(sectionForTab("scholarship", "deadlines")).toBe("dates");
    expect(sectionForTab("scholarship", "workspace")).toBe("my-plan");
    expect(sectionForTab("country", "research")).toBe("country-research");
    expect(sectionForTab("country", "overview")).toBeNull();
    expect(sectionForTab("programme", "nonsense")).toBeNull();
    expect(sectionForTab("programme", null)).toBeNull();
  });
});

describe("deadline key fact", () => {
  it("never gives a date-only deadline a time", () => {
    const f = deadlineKeyFact([makeEvent({ localDate: "2027-01-15", dateOnly: true })], TODAY);
    expect(f.value).toBe("15 Jan 2027");
    expect(f.detail[0]).toBe("No closing time published");
    expect(f.detail.join(" ")).not.toMatch(/\d{1,2}:\d{2}/);
  });
  it("shows the time exactly as published with its zone", () => {
    const e = makeEvent({ dateOnly: false, localTime: "15:00", timeZone: "GMT+2 (as stated)", utc: "2027-01-15T13:00Z", cairo: "2027-01-15 15:00" });
    expect(publishedTimeText(e)).toBe("15:00 GMT+2 (as stated)");
    expect(deadlineKeyFact([e], TODAY).tone).toBe("stated");
  });
  it("keeps conflicts and ambiguous zones visible as warnings", () => {
    const f = deadlineKeyFact(
      [makeEvent({ dateOnly: false, localTime: "23:59", timeZone: "CET", utc: null, zoneNote: "CET named on a summer-time date", conflict: { withIds: ["DL-2"] } as never })],
      TODAY,
    );
    expect(f.tone).toBe("caution");
    expect(f.warn).toEqual(["Official sources conflict", "Time zone ambiguous; read the time as published"]);
  });
  it("says Not captured when nothing is published, and never invents an upcoming date", () => {
    expect(deadlineKeyFact([], TODAY).value).toBe(NOT_CAPTURED_TEXT);
    const passed = deadlineKeyFact([makeEvent({ localDate: "2026-01-10" })], TODAY);
    expect(passed.value).toBe("No upcoming date captured");
    expect(passed.detail[0]).toMatch(/passed/);
  });
});

describe("programme key facts", () => {
  it("states classes or Not captured, never a verdict", () => {
    const p = makeDataset([{ english: undefined, costs: null, duration: null, scholarships: [] }]).programmes[0];
    const facts = programmeKeyFacts(p, [], [], TODAY, { captured: 2, total: 10 });
    expect(facts.map((f) => f.key)).toEqual(["funding", "deadline", "english", "tuition", "duration", "research"]);
    const byKey = Object.fromEntries(facts.map((f) => [f.key, f]));
    expect(byKey.funding.value).toBe("No linked route recorded");
    expect(byKey.funding.detail).toContain("Not proof that none exists");
    expect(byKey.english.value).toBe(NOT_CAPTURED_TEXT);
    expect(byKey.deadline.value).toBe(NOT_CAPTURED_TEXT);
    expect(byKey.duration.value).toBe(NOT_CAPTURED_TEXT);
    const all = facts.flatMap((f) => [f.value, ...f.detail]).join(" ");
    expect(all).not.toMatch(/\beligible\b|\bfunded\b|guarantee|best|recommended/i);
  });
  it("gives coverage words of linked routes, and flags a separate scholarship application", () => {
    const p = makeDataset([{}]).programmes[0];
    const facts = programmeKeyFacts(p, [makeLink({ coverage: "tuition-only", applicationRoute: "separate-application" })], [], TODAY, { captured: 1, total: 10 });
    const funding = facts.find((f) => f.key === "funding")!;
    expect(funding.detail).toContain("1 linked route");
    expect(funding.detail.join(" ")).toMatch(/separate/i);
    expect(funding.value).not.toMatch(/funded/i);
  });
});

describe("stated amounts", () => {
  const fact = (amount: string | null, currency: string | null, unit: string | null) => ({ amount, currency, unit }) as CountryFact;
  it("keeps distinct amounts apart and never merges, averages or converts them", () => {
    const r = statedAmounts([fact("876", "EUR", "per month"), fact("992", "EUR", "per month"), fact("876", "EUR", "per month"), fact(null, null, null)], 1);
    expect(r).toEqual({ values: ["EUR 876 per month"], more: 1 });
  });
  it("keeps the published decimals", () => {
    expect(formatStatedAmount("45934.20")).toBe("45,934.20");
    expect(formatStatedAmount("11904")).toBe("11,904");
    expect(formatStatedAmount("varies")).toBe("varies");
  });
  it("shows the first clause of an allowance and leaves the rest for the section", () => {
    expect(allowanceHead("HUF 43,700 per month; stopped if the course is not attended")).toBe("HUF 43,700 per month");
    expect(allowanceHead("EUR 1,000 per month")).toBe("EUR 1,000 per month");
    expect(allowanceHead(null)).toBeNull();
  });
});

describe("country key facts", () => {
  const research = { iso: "CA", country: "Canada", verifiedOn: "2026-12-25", counts: { routes: 6 }, legalStatusCounts: { current: 15, unresolved: 1 }, detail: "x" } as ResearchCountrySummary;
  it("collapses an empty catalogue profile to one Not captured cell and points to the research", () => {
    const facts = countryKeyFacts(null, research);
    expect(facts.map((f) => f.key)).toEqual(["statements", "after", "legal"]);
    expect(facts[0].value).toBe(NOT_CAPTURED_TEXT);
    expect(facts[1]).toMatchObject({ value: "6 routes researched", section: "country-research" });
    expect(facts[2].tone).toBe("caution");
  });
  it("uses stated amounts with their check date, and Not captured for empty topics", () => {
    const f = (topic: CountryFact["topic"], attribute: string, amount: string | null) =>
      ({ topic, attribute, amount, currency: amount ? "EUR" : null, unit: amount ? "per month" : null, verifiedOn: "2026-11-27" }) as CountryFact;
    const profile = { topics: { costs: [f("costs", "living_costs", "876")], funds: [f("funds", "proof_of_funds", "992")] }, records: [], verifiedRange: ["2026-11-01", "2026-11-27"] } as unknown as CountryProfile;
    const facts = Object.fromEntries(countryKeyFacts(profile, null).map((x) => [x.key, x]));
    expect(facts.currency.value).toBe("EUR");
    expect(facts.living.value).toBe("EUR 876 per month");
    expect(facts.living.detail).toContain("Checked 27 Nov 2026");
    expect(facts.visa).toMatchObject({ value: NOT_CAPTURED_TEXT, section: "country-overview" });
    expect(facts.visa.detail[0]).toMatch(/not “none”/);
  });
});

describe("my plan record", () => {
  it("has no record until the visitor adds one, and counts only this opportunity", () => {
    const data = emptyPlannerData();
    expect(planRecord("PRG-A", data).hasRecord).toBe(false);
    data.shortlist.push(newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" }));
    data.applications.push(newApplication({ opportunityId: "PRG-B", kind: "programme", labelSnapshot: "Beta" }));
    const r = planRecord("PRG-A", data);
    expect(r.hasRecord).toBe(true);
    expect(r.shortlist?.opportunityId).toBe("PRG-A");
    expect(r.applications).toHaveLength(0);
  });
});
