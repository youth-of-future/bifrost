import { describe, expect, it } from "vitest";
import { buildSearchIndex, normalise, searchEntries } from "./searchIndex";
import { makeDataset } from "../../tests/fixtures";

const pages = [
  { to: "/", label: "Overview", title: "Overview" },
  { to: "/compare", label: "Compare", title: "Compare programmes" },
];

const data = makeDataset([
  { id: "PRG-001", name: "MSc Data Science", institution: "Uniwersytet Jagielloński", country: "Poland", countries: ["Poland"], city: "Kraków" },
  { id: "PRG-002", name: "Sports Engineering", institution: "Test University", country: "Testland", countries: ["Testland"] },
  { id: "PRG-003", name: "Applied Data Analytics", institution: "Høgskolen i Østfold", country: "Norway", countries: ["Norway"] },
]);
data.scholarships = [{ id: "SCH-001", name: "Data Excellence Scholarship", provider: "Synthetic Foundation", country: "Testland", fundingCategory: "full-cost", verificationStatus: "", programmeIds: [], coverage: [] } as never];
data.countries = [{ name: "Poland", programmeCount: 1, scholarshipCount: 0 }, { name: "Norway", programmeCount: 1, scholarshipCount: 1 }];
data.institutions = [{ name: "Test University", countries: ["Testland"], programmeIds: ["PRG-002"] }];

describe("global search", () => {
  const index = buildSearchIndex(data, pages);

  it("matches without diacritics, in both directions", () => {
    expect(normalise("Kraków Østfold Đà Nẵng Straße")).toBe("krakow ostfold da nang strasse");
    expect(searchEntries(index, "krakow").map((e) => e.id)).toEqual(["PRG-001"]);
    expect(searchEntries(index, "Østfold").map((e) => e.id)).toEqual(["PRG-003"]);
    expect(searchEntries(index, "ostfold").map((e) => e.id)).toEqual(["PRG-003"]);
  });

  it("requires every word and ranks titles that start with the query first", () => {
    const ids = searchEntries(index, "data").map((e) => e.id);
    // "Data Excellence Scholarship" starts with the query; "MSc Data Science" and "Applied Data Analytics" only contain it
    expect(ids[0]).toBe("SCH-001");
    expect(ids).toEqual(expect.arrayContaining(["PRG-001", "PRG-003"]));
    expect(searchEntries(index, "data poland").map((e) => e.id)).toEqual(["PRG-001"]);
    expect(searchEntries(index, "data mars")).toEqual([]);
    const first = searchEntries(index, "data excellence")[0];
    expect(first.id).toBe("SCH-001");
  });

  it("finds a record by its id and links every kind to its existing route", () => {
    expect(searchEntries(index, "prg-002")[0]).toMatchObject({ kind: "programme", to: "/programmes/PRG-002" });
    expect(searchEntries(index, "norway")[0]).toMatchObject({ kind: "country", to: "/countries/Norway" });
    expect(searchEntries(index, "test university").find((e) => e.kind === "institution")?.to).toBe("/programmes?institution=Test%20University");
    expect(searchEntries(index, "compare")[0]).toMatchObject({ kind: "page", to: "/compare" });
  });

  it("returns nothing for an empty query and works before the catalogue loads", () => {
    expect(searchEntries(index, "   ")).toEqual([]);
    expect(buildSearchIndex(null, pages)).toHaveLength(2);
  });
});
