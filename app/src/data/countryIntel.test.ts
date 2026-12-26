import { describe, expect, it } from "vitest";
import { countryCounts, countrySummaries, groupTeachingLanguages } from "./countryIntel";
import { makeDataset, makeMultiCountryProgramme } from "../tests/fixtures";
import type { ExplorerDataset } from "../types/explorer";

describe("teaching-language grouping (AP-07.1)", () => {
  it("groups only exact single-language values and keeps every other wording verbatim", () => {
    const ds = makeDataset([
      { id: "A", teachingLanguage: "English" },
      { id: "B", teachingLanguage: "English" },
      { id: "C", teachingLanguage: "English (per snippet)" },
      { id: "D", teachingLanguage: "German and English (snippet)" },
      { id: "E", teachingLanguage: "not verified" },
      { id: "F", teachingLanguage: null },
    ]);
    const g = groupTeachingLanguages(ds.programmes);
    expect(g.exact).toEqual([["English", 2]]);
    // Qualified English is not merged into English; mixed and unverified wording are not reinterpreted.
    expect(g.recorded.map(([w]) => w)).toEqual(["English (per snippet)", "German and English (snippet)", "not verified"]);
    expect(g.notCaptured).toBe(1);
  });
});

describe("country counts (AP-07.1)", () => {
  it("states each figure with its own denominator and the shared multi-country definition", () => {
    const base = makeDataset([
      { id: "P1", countries: ["Germany"], institution: "Uni A" },
      { id: "P2", countries: ["Germany"], institution: "Uni A" },
      { id: "P3", countries: ["Joint (coordinator Spain)"] },
      makeMultiCountryProgramme(),
    ]);
    const data: ExplorerDataset = {
      ...base,
      scholarships: [{ id: "SCH-1", name: "Scheme", country: "Luxembourg" } as never],
      countryProfiles: [
        { name: "Germany", topics: { visa: [{} as never] }, records: [], verifiedRange: null } as never,
        { name: "Canada", topics: {}, records: [], verifiedRange: null } as never,
      ],
    };
    const summaries = countrySummaries(data);
    const counts = countryCounts(data, summaries);
    expect(summaries.map((s) => s.name).sort()).toEqual(["Belgium", "Canada", "Egypt", "Germany", "Luxembourg", "Sweden"].sort());
    expect(counts.cards).toBe(6);
    // Germany (single-country) plus Belgium, Sweden and Egypt (stops of a multi-country programme).
    expect(counts.studyDestinations).toBe(4);
    expect(counts.referenceOnly.sort()).toEqual(["Canada", "Luxembourg"]);
    expect(counts.profiles).toBe(2);
    expect(counts.withFacts).toBe(1);
    // The joint-labelled programme and the three-country programme.
    expect(counts.multiCountryProgrammes).toBe(2);
    const de = summaries.find((s) => s.name === "Germany")!;
    expect(de.institutions).toEqual([["Uni A", 2]]);
    expect(de.multiCountry).toEqual([]);
  });
});
