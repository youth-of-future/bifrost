import { describe, expect, it } from "vitest";
import { applyFilters, facetCounts } from "./filtering";
import type { Facet } from "./filtering";
import { makeCatalogue } from "../tests/fixtures";
import { programmeCoverage, programmeFacets, linksById } from "./programmeFilters";
import type { Programme } from "../types/explorer";

interface Item {
  id: string;
  colours: string[];
  size: string;
}
const items: Item[] = [
  { id: "a", colours: ["red", "blue"], size: "s" },
  { id: "b", colours: ["red"], size: "m" },
  { id: "c", colours: ["green"], size: "s" },
  { id: "d", colours: [], size: "m" },
];
const facets: Facet<Item>[] = [
  { key: "colour", values: (i) => i.colours },
  { key: "size", values: (i) => [i.size] },
];

describe("faceted filtering", () => {
  it("treats an empty selection as no filter", () => {
    expect(applyFilters(items, facets, {}).map((i) => i.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("is OR within a facet and returns each item once even when several of its values match", () => {
    expect(applyFilters(items, facets, { colour: ["red", "blue"] }).map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("is AND between facets and with predicates", () => {
    expect(applyFilters(items, facets, { colour: ["red", "green"], size: ["s"] }).map((i) => i.id)).toEqual(["a", "c"]);
    expect(applyFilters(items, facets, { colour: ["red"] }, [(i) => i.id !== "a"]).map((i) => i.id)).toEqual(["b"]);
  });

  it("never matches an item with no values for an active facet", () => {
    expect(applyFilters(items, facets, { colour: ["red", "blue", "green"] }).map((i) => i.id)).not.toContain("d");
  });

  it("counts each option against the other facets only, each item once per value", () => {
    const counts = facetCounts(items, facets, { colour: ["red"], size: ["s"] }, "colour");
    // the colour selection itself is ignored for colour counts; size=s keeps a and c
    expect(Object.fromEntries(counts)).toEqual({ red: 1, blue: 1, green: 1 });
    const sizeCounts = facetCounts(items, facets, { colour: ["red"] }, "size");
    expect(Object.fromEntries(sizeCounts)).toEqual({ s: 1, m: 1 });
  });
});

describe("programme funding coverage", () => {
  const data = makeCatalogue();
  const byId = linksById(data);
  const p = (id: string) => data.programmes.find((x) => x.id === id) as Programme;

  it("collects every coverage class of a programme's routes, once each, in display order", () => {
    expect(programmeCoverage(p("PRG-A"), byId)).toEqual(["full-cost", "partial-tuition"]);
  });

  it("keeps 'coverage not stated' (a route exists) distinct from 'no linked route'", () => {
    expect(programmeCoverage(p("PRG-C"), byId)).toEqual(["unknown"]);
    expect(programmeCoverage(p("PRG-D"), byId)).toEqual(["none"]);
  });

  it("counts unique programmes, not relationships, per coverage option", () => {
    const counts = facetCounts(data.programmes, programmeFacets(data), {}, "funding");
    // 2 partial-tuition relationships (PRG-A, PRG-B) -> 2 programmes; PRG-A's two links count once per class
    expect(Object.fromEntries(counts)).toEqual({ "full-cost": 1, "partial-tuition": 2, unknown: 1, none: 1 });
  });

  it("combines university and funding filters with AND, and funding options with OR", () => {
    const f = programmeFacets(data);
    const ids = (sel: Record<string, string[]>) => applyFilters(data.programmes, f, sel).map((x) => x.id).sort();
    expect(ids({ institution: ["Alpha University"] })).toEqual(["PRG-A", "PRG-D"]);
    expect(ids({ institution: ["Alpha University"], funding: ["partial-tuition"] })).toEqual(["PRG-A"]);
    expect(ids({ funding: ["partial-tuition", "none"] })).toEqual(["PRG-A", "PRG-B", "PRG-D"]);
    expect(ids({ institution: ["Gamma consortium (not verified)"], funding: ["full-cost"] })).toEqual([]);
  });

  it("treats routes embedded in the programme record as routes, never as 'no linked route'", () => {
    const embedded = { ...p("PRG-D"), scholarships: [{ ...makeEmbedded(), coverage: "full-tuition" }] } as Programme;
    expect(programmeCoverage(embedded, byId)).toEqual(["full-tuition"]);
  });
});

function makeEmbedded() {
  return {
    id: null,
    name: "Embedded route",
    coverage: "full-tuition",
    currentCycle: true,
    tuitionAmount: null,
    tuitionCurrency: null,
    tuitionCoveragePercent: null,
    scholarshipAmount: null,
    remainingTuition: null,
    livingAllowanceAmount: null,
    livingAllowanceCurrency: null,
    livingAllowanceFrequency: null,
    applicationRoute: null,
    nominationRequired: null,
    returnHomeRestriction: null,
    englishDeadline: null,
    referenceRequirements: { mandatoryTotal: null, academicMinimum: null, professionalMinimum: null, professionalPermitted: null, optional: null, submissionMethod: null },
  };
}
