import { describe, expect, it } from "vitest";
import {
  coverageWords,
  daysLeftLabel,
  englishSummary,
  explorerLayout,
  facetOptions,
  mostRestrictiveFilter,
  parseIdList,
  placeSummary,
  toggleId,
  tuitionSummary,
  urgency,
} from "./discoverView";
import type { Facet } from "./filtering";
import { makeDataset } from "../tests/fixtures";

type Item = { id: string; country: string; tag: string; name: string };
const items: Item[] = [
  { id: "1", country: "DE", tag: "a", name: "Alpha" },
  { id: "2", country: "DE", tag: "b", name: "Beta" },
  { id: "3", country: "IT", tag: "a", name: "Gamma" },
  { id: "4", country: "IT", tag: "a", name: "Delta" },
];
const facets: Facet<Item>[] = [
  { key: "country", values: (i) => [i.country] },
  { key: "tag", values: (i) => [i.tag] },
];

describe("mostRestrictiveFilter", () => {
  it("names the single filter whose removal brings back the most items", () => {
    const res = mostRestrictiveFilter(items, facets, { country: ["DE"], tag: ["b"] }, { q: (i) => i.name.includes("m") }, [
      { id: "c", label: "Germany", facet: "country", value: "DE" },
      { id: "t", label: "Tag b", facet: "tag", value: "b" },
      { id: "q", label: "Search m", predicate: "q" },
    ]);
    // without "Tag b": DE + "m" -> none; without Germany: tag b + "m" -> none; without the search: DE + b -> Beta
    expect(res).toEqual({ atom: { id: "q", label: "Search m", predicate: "q" }, count: 1 });
  });

  it("keeps other values of the same facet selected when one value is removed", () => {
    const res = mostRestrictiveFilter(items, facets, { country: ["DE", "IT"], tag: ["c"] }, {}, [
      { id: "de", label: "Germany", facet: "country", value: "DE" },
      { id: "c", label: "Tag c", facet: "tag", value: "c" },
    ]);
    expect(res?.atom.id).toBe("c");
    expect(res?.count).toBe(4);
  });

  it("returns null when no single removal brings anything back", () => {
    expect(mostRestrictiveFilter(items, facets, { country: ["FR"], tag: ["z"] }, {}, [
      { id: "fr", label: "France", facet: "country", value: "FR" },
      { id: "z", label: "Tag z", facet: "tag", value: "z" },
    ])).toBeNull();
  });
});

describe("small view helpers", () => {
  it("builds options in the given order with counts, zero when absent", () => {
    expect(facetOptions(["a", "b"], { a: "A" }, new Map([["a", 3]]), { b: "hint" })).toEqual([
      { value: "a", label: "A", count: 3, hint: undefined },
      { value: "b", label: "b", count: 0, hint: "hint" },
    ]);
  });

  it("parses id lists from repeated and comma-separated URL values and toggles with a cap", () => {
    expect(parseIdList(["PRG-1,PRG-2", "PRG-2", " PRG-3 ", ""])).toEqual(["PRG-1", "PRG-2", "PRG-3"]);
    expect(toggleId(["a"], "b", 2)).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "c", 2)).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a", 2)).toEqual(["b"]);
  });

  it("treats an unknown width as wide and splits at the rail and preview widths", () => {
    expect(explorerLayout(null)).toBe("wide");
    expect(explorerLayout(1144)).toBe("wide");
    expect(explorerLayout(1000)).toBe("medium");
    expect(explorerLayout(728)).toBe("narrow");
  });

  it("states days left in words and grades urgency without verdicts", () => {
    expect(daysLeftLabel(0)).toBe("Today");
    expect(daysLeftLabel(1)).toBe("Tomorrow");
    expect(daysLeftLabel(12)).toBe("in 12 days");
    expect(daysLeftLabel(-2)).toBe("Passed");
    expect(daysLeftLabel(null)).toBe("Date unclear");
    expect([urgency(3), urgency(30), urgency(90), urgency(-1)]).toEqual(["close", "soon", "later", "none"]);
  });

  it("never turns a funding route into 'funded': unknown coverage and no route keep their own words", () => {
    expect(coverageWords(["none"])).toMatchObject({ primary: "No linked funding route", none: true, more: 0 });
    expect(coverageWords(["unknown"])).toMatchObject({ primary: "Coverage not stated", none: false });
    expect(coverageWords(["full-cost", "partial-tuition"])).toMatchObject({ primary: "Tuition and living costs", more: 1 });
  });
});

describe("programme summaries", () => {
  const [base] = makeDataset([{ id: "PRG-X", name: "X", institution: "U", country: "Germany", countries: ["Germany"] }]).programmes;

  it("keeps an uncaptured English requirement and tuition as 'Not captured'", () => {
    expect(englishSummary(base)).toEqual({ text: "Not captured", captured: false });
    expect(tuitionSummary(base)).toEqual({ text: "Not captured", captured: false });
  });

  it("states the lowest IELTS overall, or 'text only' when only wording is held", () => {
    expect(englishSummary({ ...base, english: { tests: [{ exam: "IELTS Academic", overall: "6.5", components: null }, { exam: "IELTS", overall: "7.0", components: null }], alternatives: [], timing: null } as never }).text).toBe("IELTS 6.5");
    expect(englishSummary({ ...base, englishRequirements: { ...base.englishRequirements, testsAccepted: "IELTS or TOEFL" } }).text).toBe("Stated as text only");
  });

  it("never assigns a joint or multi-country programme to one country", () => {
    expect(placeSummary(base)).toMatchObject({ multi: false, names: ["Germany"] });
    expect(placeSummary({ ...base, countries: ["Joint (coordinator Spain)"], country: "Joint (coordinator Spain)" })).toMatchObject({ multi: true, jointLabel: "Joint programme (coordinator Spain)", names: ["Spain"] });
    expect(placeSummary({ ...base, countries: ["Germany", "Italy"] })).toMatchObject({ multi: true, names: ["Germany", "Italy"] });
  });
});
