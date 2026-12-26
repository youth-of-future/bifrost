import { describe, expect, it } from "vitest";
import { makeCatalogue13, makeDataset } from "../tests/fixtures";
import {
  NOT_CAPTURED,
  availabilityValues,
  completenessSummary,
  englishTimingValue,
  englishValues,
  programmeCompleteness,
  programmeRoutes,
  scholarshipFacets,
  tuitionValue,
  advancedProgrammeFacets,
} from "./insights";
import { applyFilters } from "./filtering";
import { buildContextIndex } from "./deadlines";

const ds = makeCatalogue13();
const A = ds.programmes.find((p) => p.id === "PRG-A")!;
const B = ds.programmes.find((p) => p.id === "PRG-B")!;

describe("English filter values", () => {
  it("keeps test variants distinct and treats a medium-of-instruction route as a route, not an exemption", () => {
    const v = englishValues(A);
    expect(v).toContain("ielts-academic");
    expect(v).toContain("moi");
    expect(v).not.toContain("ielts-general"); // General Training is listed as NOT accepted
    expect(v).not.toContain("exemption");
  });
  it("shows a missing requirement as not captured, never as 'no requirement'", () => {
    expect(englishValues(B)).toEqual([NOT_CAPTURED]);
    expect(englishTimingValue(B)).toBe(NOT_CAPTURED);
    expect(englishTimingValue(A)).toBe("at-application");
  });
});

describe("availability and fees", () => {
  it("never calls a round open from a closing date alone", () => {
    const p = makeDataset([{ deadlines: [{ purpose: "General admission / self-funded", date: "2027-03-01", time: null, timeZone: null, opensOn: null, verified: true, claimIds: [] }] }]).programmes[0];
    expect(availabilityValues(p, "2027-01-01")).toEqual(["opening-unknown"]);
    const opened = { ...p, deadlines: [{ ...p.deadlines[0], opensOn: "2026-10-01" }] };
    expect(availabilityValues(opened, "2027-01-01")).toEqual(["open"]);
    expect(availabilityValues(opened, "2027-04-01")).toEqual(["closed"]);
    expect(availabilityValues(B, "2027-01-01")).toEqual([NOT_CAPTURED]);
  });
  it("classifies tuition from structured amounts only", () => {
    expect(tuitionValue(A)).toBe("stated");
    expect(tuitionValue(B)).toBe(NOT_CAPTURED);
  });
});

describe("research completeness", () => {
  it("is reported per area and names missing funding as a possible research gap", () => {
    const areas = programmeCompleteness(B);
    expect(areas).toHaveLength(10);
    const s = completenessSummary(areas);
    expect(s.captured + s.partial + s.missing).toBe(10);
    expect(areas.find((a) => a.area === "english")!.state).toBe("missing");
    const full = programmeCompleteness(A);
    expect(full.find((a) => a.area === "english")!.state).toBe("captured");
    expect(full.find((a) => a.area === "relevance")!.note).toMatch(/not captured/);
  });
});

describe("advanced facets", () => {
  it("filters with OR within a facet and AND between facets, and personal facets only when a planner exists", () => {
    const facets = advancedProgrammeFacets("2027-01-01", null);
    expect(facets.some((f) => f.key === "mine")).toBe(false);
    expect(applyFilters(ds.programmes, facets, { english: ["moi", "ielts-academic"] }).map((p) => p.id)).toEqual(["PRG-A"]);
    expect(applyFilters(ds.programmes, facets, { english: [NOT_CAPTURED], discipline: ["data-cs-ai"] })).toHaveLength(0);
    const personal = advancedProgrammeFacets("2027-01-01", { shortlisted: new Set(["PRG-B"]), applicationStage: new Map([["PRG-B", "submitted"]]) });
    expect(applyFilters(ds.programmes, personal, { mine: ["shortlisted"] }).map((p) => p.id)).toEqual(["PRG-B"]);
    expect(applyFilters(ds.programmes, personal, { appstage: ["none"] })).toHaveLength(3);
  });
});

describe("scholarships", () => {
  it("lists every scheme once, including unlinked schemes", () => {
    const facets = scholarshipFacets(ds, "2027-01-01");
    expect(applyFilters(ds.scholarships!, facets, { linked: ["unlinked"] }).map((s) => s.id)).toEqual(["SCH-2"]);
    expect(applyFilters(ds.scholarships!, facets, { coverage: ["no-linked-programme"] }).map((s) => s.id)).toEqual(["SCH-2"]);
    expect(programmeRoutes(ds, A).schemes.map((s) => s.id)).toEqual(["SCH-1"]);
  });
  it("gives general procedures their public name instead of a bare id", () => {
    const ctx = buildContextIndex(ds);
    const e = ds.deadlines!.find((x) => x.id === "DL-imm")!;
    expect(ctx(e).opportunities[0]).toMatchObject({ kind: "context", name: "Student visa appointment window", countries: ["Germany"] });
  });
});
