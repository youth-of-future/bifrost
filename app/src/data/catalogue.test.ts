import { describe, expect, it } from "vitest";
import { coverageMix, daysBetween, upcomingDeadlines, catalogueStats } from "./catalogue";
import { isMultiCountryProgramme, isoForCountry, parseCountryLabel } from "./countries";
import { formatIsoDate, parseIsoDate } from "./dates";
import { evidenceStatus } from "./evidence";
import { makeDataset } from "../tests/fixtures";
import type { DeadlineEvent } from "../types/explorer";

function evt(id: string, localDate: string, localTime: string | null = null): DeadlineEvent {
  return {
    id, kind: "application", localDate, localTime, timeZone: localTime ? "CET" : null, cairo: null, cairoNote: null,
    dateOnly: localTime === null, class: "confirmed", roundFunding: null, intake: null, description: "", sourceUrl: null,
    sourceUrls: [], evidence: [], opportunityIds: [], claimIds: [],
  };
}

describe("country labels", () => {
  it("maps catalogue names to ISO codes and never guesses unknown ones", () => {
    expect(isoForCountry("United Kingdom")).toBe("GB");
    expect(isoForCountry("USA")).toBe("US");
    expect(isoForCountry("Atlantis")).toBeNull();
  });

  it("keeps qualifiers, recognises joint labels and treats blanks as unknown", () => {
    expect(parseCountryLabel("United Kingdom (unconfirmed)")).toMatchObject({ kind: "country", iso: "GB", qualifier: "unconfirmed" });
    expect(parseCountryLabel("Joint (Finland, Denmark, Atlantis)")).toMatchObject({ kind: "joint", members: ["Finland", "Denmark"] });
    expect(parseCountryLabel("Joint")).toMatchObject({ kind: "joint", detail: null });
    expect(parseCountryLabel("")).toMatchObject({ kind: "unknown", name: "Country not recorded" });
    expect(parseCountryLabel("unresolved")).toMatchObject({ kind: "unknown" });
    expect(parseCountryLabel("Atlantis")).toMatchObject({ kind: "country", iso: null });
  });
});

describe("dates", () => {
  it("formats calendar dates without time-zone shifts and rejects malformed input", () => {
    expect(formatIsoDate("2027-01-04")).toBe("4 Jan 2027");
    expect(parseIsoDate("2027-13-01")).toBeNull();
    expect(formatIsoDate("soon")).toBe("soon");
    expect(daysBetween("2026-12-24", "2027-01-01")).toBe(8);
    expect(daysBetween("2026-12-24", "bad")).toBeNull();
  });
});

describe("catalogue selectors", () => {
  it("returns the soonest upcoming deadlines in a stable order, excluding past ones", () => {
    const ds = makeDataset();
    ds.deadlines = [evt("E3", "2027-02-01"), evt("E1", "2026-01-01"), evt("E2", "2027-01-10", "12:00"), evt("E4", "2027-01-10")];
    expect(upcomingDeadlines(ds, "2026-12-24", 5).map((e) => e.id)).toEqual(["E2", "E4", "E3"]);
    expect(upcomingDeadlines(makeDataset(), "2026-12-24", 5)).toEqual([]);
  });

  it("counts coverage categories in a fixed order and maps unexpected values to 'not stated'", () => {
    const ds = makeDataset();
    ds.fundingLinks = (["full-cost", "partial-tuition", "mystery"] as const).map((coverage, i) => ({
      id: `M${i}`, scholarshipId: "S", programmeId: "P", coverage, applicationRoute: "", academicYear: null,
      fundingStatus: null, restrictions: null, uncertainty: null, deadlineClaimId: null,
    }));
    expect(coverageMix(ds)).toEqual([
      { key: "full-cost", count: 1 },
      { key: "full-tuition", count: 0 },
      { key: "partial-tuition", count: 1 },
      { key: "living-only", count: 0 },
      { key: "unknown", count: 1 },
    ]);
    expect(coverageMix(makeDataset())).toBeNull();
  });

  it("reports missing catalogue sections as null, never zero", () => {
    const stats = catalogueStats(makeDataset([{ countries: ["Germany"] }, { id: "P2", countries: ["Joint"] }]));
    expect(stats.scholarships).toBeNull();
    expect(stats.fundingLinks).toBeNull();
    expect(stats.countries).toBe(1);
  });

  it("counts study destinations by country name and multi-country programmes by one shared definition (AP-07.1)", () => {
    const stats = catalogueStats(
      makeDataset([
        { countries: ["United Kingdom"] },
        { id: "P2", countries: ["United Kingdom (unconfirmed)"] },
        { id: "P3", countries: ["Joint (coordinator Spain)"] },
        { id: "P4", countries: ["Finland"], mobility: [{ country: "Finland" }, { country: "unresolved" }] as never },
        { id: "P5", countries: ["France", "Spain"] },
      ]),
    );
    // United Kingdom once (the qualified label is the same country); Finland, France, Spain; joint labels excluded.
    expect(stats.countries).toBe(4);
    // P3 (joint label) and P5 (two countries); P4's unresolved mobility stop is not a second country.
    expect(stats.multiCountry).toBe(2);
    expect(isMultiCountryProgramme({ countries: ["Italy"], mobility: [{ country: "Italy" }, { country: "Austria" }] })).toBe(true);
    expect(isMultiCountryProgramme({ countries: ["Italy"], mobility: [] })).toBe(false);
  });
});

describe("evidence wording", () => {
  it("never upgrades an unknown class", () => {
    expect(evidenceStatus("confirmed").label).toBe("Official source checked");
    expect(evidenceStatus("conservative-target").label).toBe("Preparation target");
    expect(evidenceStatus("something-new")).toMatchObject({ tone: "neutral", label: "Not classified" });
  });
});
