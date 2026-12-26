// AP-09 research layer: synthetic catalogue and synthetic research partitions only (no real applicant data, no real research text).
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue13 } from "../tests/fixtures";
import { clearResearchCache, isResearchPath, loadResearch } from "../data/research";
import { ADVANCED_FACETS, NOT_CAPTURED, advancedProgrammeFacets } from "../data/insights";
import { ClaimBody } from "../components/ClaimBody";
import type { ExplorerDataset } from "../types/explorer";

const SRC = "https://example.org/synthetic-source";

function catalogue(): ExplorerDataset {
  const ds = makeCatalogue13();
  ds.schemaVersion = "2.0";
  const a = ds.programmes.find((p) => p.id === "PRG-A")!;
  a.research = {
    domains: ["requirements", "deadlines", "finance"],
    englishTests: ["IELTS"],
    moi: "discretionary",
    gre: "not-stated",
    researchKinds: ["research-group"],
    identityNotice: "alias-unresolved",
    verifiedOn: "2026-12-20",
    detail: "research/programmes/PRG-901.json",
  };
  ds.researchCountries = [
    { iso: "CA", country: "Canada", summary: "Synthetic country summary.", verifiedOn: "2026-12-20", counts: { routes: 1 }, legalStatusCounts: { current: 1 }, detail: "research/countries/CA.json" },
  ];
  ds.researchCoverage = {
    assignments: ["DOT-06", "DOT-07", "DOT-08", "DOT-09", "DOT-10"],
    programmesWithResearch: 1,
    programmesByDomain: { requirements: 1, deadlines: 1, finance: 1 },
    scholarshipsWithResearch: 0,
    countriesWithResearch: 1,
    deadlineObservationGroups: { evidence: 1, promote: 1 },
    researchItems: 2,
    curriculumModules: 0,
    partitionFiles: 3,
    partitionBytes: 1000,
  };
  return ds;
}

const PARTITIONS: Record<string, unknown> = {
  "research/programmes/PRG-901.json": {
    id: "PRG-A",
    schema: "research-1",
    identityNotice: { treatment: "alias-unresolved", note: "Synthetic alias note.", ids: ["PRG-A", "PRG-D"] },
    requirements: [{ record: "REQ-1", academic: { summary: "Synthetic bachelor in a quantitative subject." }, exams: { gre: "not-stated" }, sources: [SRC], verifiedOn: "2026-12-20" }],
    finance: {
      costs: [{ category: "application_fee", amount: 0, amountKnown: true, currency: "EUR", sources: [SRC] }, { category: "tuition", amountKnown: false, sources: [SRC] }, { category: "housing_deposit", amountRange: [250, 500], amountKnown: false, currency: "EUR", sources: [SRC] }],
      scenarios: [{ type: "self-funded", currency: "DKK", figures: { application_fee: 750 }, proofOfFunds: { amount: 11904, currency: "EUR", period: "per year" }, missingInputs: ["Synthetic housing cost"] }],
    },
    deadlineEvidence: [
      { group: "OG-T1", date: "2027-01-31", dateOnly: true, type: "Synthetic priority round", decision: "evidence", reason: "Synthetic wording is uncertain.", sources: [SRC] },
      { group: "OG-T2", date: "2027-02-15", time: "23:59", zone: "CET", type: "Synthetic main round", decision: "promote", sources: [SRC] },
    ],
  },
  "research/countries/CA.json": {
    schema: "research-1",
    iso: "CA",
    name: "Canada",
    summary: "Synthetic country summary.",
    routes: [{ name: "Synthetic study permit", category: "study", legalStatus: "current", sources: [SRC] }],
  },
  "research/research-index.json": {
    schema: "research-1",
    kindLabels: { "research-group": "Research group or lab", "thesis-route": "Thesis route" },
    items: [
      { id: "RI-1", kind: "research-group", name: "Synthetic Sports Lab", text: "Synthetic tracking research.", programmeIds: ["PRG-A"], access: "stated", sources: [SRC] },
      { id: "RI-2", kind: "thesis-route", name: "Synthetic Thesis Route", text: "Synthetic thesis text.", programmeIds: ["PRG-B"], access: "not-confirmed", sources: [SRC] },
    ],
    modules: [],
  },
};

const fetchMock = vi.fn(async (url: string) => {
  const m = /^\.\/data\/(research\/.+)$/.exec(String(url));
  if (m) {
    const body = PARTITIONS[m[1]];
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404, json: async () => ({}) };
  }
  return { ok: true, status: 200, json: async () => catalogue() };
});

beforeEach(() => {
  localStorage.clear();
  clearResearchCache();
  fetchMock.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 26, 9, 0, 0));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const go = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};

describe("research partition loader", () => {
  it("accepts only the generator's partition paths", () => {
    expect(isResearchPath("research/programmes/PRG-084.json")).toBe(true);
    expect(isResearchPath("research/scholarships/SCH-005.json")).toBe(true);
    expect(isResearchPath("research/countries/SE.json")).toBe(true);
    expect(isResearchPath("research/research-index.json")).toBe(true);
    for (const bad of [
      null,
      undefined,
      "",
      "https://example.org/research/programmes/PRG-084.json",
      "../applications/private-import/backup.json",
      "research/programmes/PRG-084.json?x=1",
      "research/programmes/../../explorer-data.json",
      "research/private/PRG-084.json",
      "research/countries/se.json",
      "research/programmes/PRG-84.json",
    ])
      expect(isResearchPath(bad)).toBe(false);
  });

  it("refuses non-partition paths without fetching, rejects an unexpected format and allows a retry after failure", async () => {
    await expect(loadResearch("applications/private-research/x.json")).rejects.toThrow(/Not a research partition/);
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ schema: "other" }) });
    await expect(loadResearch("research/countries/CA.json")).rejects.toThrow(/unexpected format/);
    // the failed load is not cached: the next call fetches again and succeeds
    await expect(loadResearch<{ iso: string }>("research/countries/CA.json")).resolves.toMatchObject({ iso: "CA" });
    await loadResearch("research/countries/CA.json");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("research facets", () => {
  it("marks programmes without research as not captured, never as a negative value", () => {
    const ds = catalogue();
    const facets = advancedProgrammeFacets("2026-12-26", null);
    const value = (key: string, id: string) => facets.find((f) => f.key === key)!.values(ds.programmes.find((p) => p.id === id)!);
    expect(value("rtests", "PRG-A")).toEqual(["IELTS"]);
    expect(value("rgre", "PRG-A")).toEqual(["not-stated"]);
    expect(value("rmoi", "PRG-A")).toEqual(["discretionary"]);
    for (const key of ["rtests", "rmoi", "rgre", "rkind", "rdomain"]) expect(value(key, "PRG-B")).toEqual([NOT_CAPTURED]);
    // every research facet has a label for "not captured" and the research group
    for (const key of ["rtests", "rmoi", "rgre", "rkind", "rdomain"]) {
      const spec = ADVANCED_FACETS.find((f) => f.key === key)!;
      expect(spec.group).toBe("research");
      expect(spec.labels[NOT_CAPTURED]).toBeTruthy();
      expect(spec.labels[NOT_CAPTURED]).not.toMatch(/^(no|none|not required)$/i);
    }
  });
});

describe("public summaries", () => {
  it("labels a public summary and leaves ordinary statements unlabelled", () => {
    const { unmount } = render(<ClaimBody text="Synthetic summary of a longer passage: 60 ECTS; deadline 15 January 2027." textBasis="public-summary" />);
    expect(screen.getByText(/Public summary of a longer source passage/)).toBeInTheDocument();
    unmount();
    render(<ClaimBody text="Synthetic short statement." />);
    expect(screen.queryByText(/Public summary of a longer source passage/)).not.toBeInTheDocument();
  });
});

describe("programme research detail", () => {
  it("shows the identity notice in the header and loads the partition only on the research tab", async () => {
    go("#/programmes/PRG-A");
    expect(await screen.findByText(/Possible duplicate record \(kept separate until confirmed\)/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("research/programmes"))).toBe(false);
  });

  it("renders requirements, finance and deadline observations with their decision labels", async () => {
    go("#/programmes/PRG-A?tab=research");
    expect(await screen.findByRole("heading", { level: 2, name: "Research and careers" })).toBeInTheDocument();
    expect(await screen.findByText("Synthetic bachelor in a quantitative subject.")).toBeInTheDocument();
    expect(screen.getByText("Synthetic alias note.", { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "PRG-D" })).toBeInTheDocument();
    // a published zero fee shows as an amount; an unpublished amount is never shown as zero
    expect(screen.getByText("EUR 0")).toBeInTheDocument();
    expect(screen.getByText("Amount not published")).toBeInTheDocument();
    // a published range is shown as a range, never as unknown and never averaged
    expect(screen.getByText("EUR 250 to 500 (range)")).toBeInTheDocument();
    // proof of funds keeps its own currency even when the scenario is in another one
    const pof = screen.getByText("Proof of funds (not an expense)").closest("div")!;
    expect(within(pof).getByText(/EUR 11,904/)).toBeInTheDocument();
    expect(within(pof).queryByText(/DKK/)).not.toBeInTheDocument();
    expect(screen.getByText(/Synthetic housing cost/)).toBeInTheDocument();
    expect(screen.getByText("Evidence only (not a calendar deadline)")).toBeInTheDocument();
    expect(screen.getByText("Added to the calendar")).toBeInTheDocument();
    // no stray "0" rendered for empty sections, and no ranking wording
    const panel = screen.getByRole("heading", { level: 2, name: "Research and careers" }).closest("section")!;
    expect(within(panel).queryByText(/^0$/)).not.toBeInTheDocument();
    expect(within(panel).queryByText(/best|top pick|score/i)).not.toBeInTheDocument();
  });

  it("shows a load failure with a retry that fetches the partition again", async () => {
    const original = fetchMock.getMockImplementation()!;
    let failNext = true;
    fetchMock.mockImplementation(async (url: string) => {
      if (failNext && String(url).includes("research/programmes/")) {
        failNext = false;
        return { ok: false, status: 500, json: async () => ({}) };
      }
      return original(url);
    });
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/programmes/PRG-A?tab=research");
    expect(await screen.findByText("The programme research detail could not be loaded")).toBeInTheDocument();
    expect(screen.getByText(/HTTP 500/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Synthetic bachelor in a quantitative subject.")).toBeInTheDocument();
    expect(screen.queryByText("The programme research detail could not be loaded")).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([u]) => String(u).includes("research/programmes/")).length).toBe(2);
    fetchMock.mockImplementation(original);
  });

  it("makes the scrollable English test table a named, keyboard-focusable region", async () => {
    go("#/programmes/PRG-A?tab=english");
    const region = await screen.findByRole("region", { name: "Accepted English tests, scrollable" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });

  it("states a research gap for a programme without research detail", async () => {
    go("#/programmes/PRG-B?tab=research");
    expect(await screen.findByText(/No further research detail for this programme. This is a research gap, not a negative finding./)).toBeInTheDocument();
  });
});

describe("research explorer and research-only countries", () => {
  it("lists evidence items with coverage, kinds and programme links", async () => {
    go("#/research");
    expect(await screen.findByRole("heading", { level: 1, name: "Research and sports evidence" })).toBeInTheDocument();
    expect(await screen.findByText("Synthetic Sports Lab")).toBeInTheDocument();
    expect(screen.getByText("Synthetic Thesis Route")).toBeInTheDocument();
    expect(screen.getByText(/2 of 2 items/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Kind of evidence" })).toBeInTheDocument();
    expect(screen.getByText(/does not guarantee supervision/)).toBeInTheDocument();
  });

  it("filters to items whose source states student access", async () => {
    go("#/research?access=1");
    expect(await screen.findByText("Synthetic Sports Lab")).toBeInTheDocument();
    expect(screen.queryByText("Synthetic Thesis Route")).not.toBeInTheDocument();
  });

  it("shows each item's title, kind, check date, sources and access caveat", async () => {
    go("#/research");
    const title = await screen.findByRole("heading", { level: 3, name: "Synthetic Sports Lab" });
    const item = title.closest("li")!;
    expect(within(item).getByText("Research group or lab")).toBeInTheDocument();
    expect(within(item).getByText("Synthetic tracking research.")).toBeInTheDocument();
    expect(within(item).getByRole("link", { name: /example\.org/ })).toHaveAttribute("href", SRC);
    expect(within(item).getByRole("link", { name: /Alpha/ })).toHaveAttribute("href", "#/programmes/PRG-A?tab=research");
    expect(within(item).getByText("Access: stated")).toBeInTheDocument();
    const other = screen.getByRole("heading", { level: 3, name: "Synthetic Thesis Route" }).closest("li")!;
    expect(within(other).getByText("Student access not confirmed")).toBeInTheDocument();
  });

  it("shows 20 items at a time, with a Show more step kept in the URL", async () => {
    const original = fetchMock.getMockImplementation()!;
    const many = Array.from({ length: 45 }, (_, n) => ({ id: `RI-${n}`, kind: "research-group", name: `Synthetic group ${n + 1}`, text: "Synthetic text.", access: "not-confirmed", sources: [SRC] }));
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith("research/research-index.json")
        ? { ok: true, status: 200, json: async () => ({ schema: "research-1", kindLabels: { "research-group": "Research group or lab" }, items: many, modules: [] }) }
        : original(url),
    );
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/research");
    expect(await screen.findByText("Synthetic group 20")).toBeInTheDocument();
    expect(screen.queryByText("Synthetic group 21")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 20 of 45")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show 20 more" }));
    expect(await screen.findByText("Synthetic group 40")).toBeInTheDocument();
    expect(window.location.hash).toMatch(/pages=2/);
    await user.click(screen.getByRole("button", { name: "Show 5 more" }));
    expect(await screen.findByText("Synthetic group 45")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show \d+ more/ })).not.toBeInTheDocument();
    fetchMock.mockImplementation(original);
  });

  it("states an empty result with a way to clear the search and filters", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/research?q=nothing-matches-this");
    expect(await screen.findByText("No evidence item matches these filters")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(await screen.findByText("Synthetic Sports Lab")).toBeInTheDocument();
    expect(window.location.hash).not.toMatch(/q=/);
  });

  it("puts the filters in a bottom sheet behind one Filters button on a phone", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 767px)", media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/research?kind=thesis-route");
    const button = await screen.findByRole("button", { name: "Filters (1)" });
    expect(await screen.findByText("Synthetic Thesis Route")).toBeInTheDocument();
    expect(screen.queryByText("Synthetic Sports Lab")).not.toBeInTheDocument();
    await user.click(button);
    const sheet = screen.getByRole("dialog", { name: "Filters" });
    const kinds = within(sheet).getByRole("group", { name: "Kind of evidence" });
    expect(within(kinds).getByRole("button", { name: /Thesis route/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(sheet).getByRole("button", { name: "Clear filters" }));
    expect(await within(sheet).findByRole("button", { name: "Show 2 items" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
  });

  it("opens a country with research but no catalogue programmes", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/countries/Canada");
    expect(await screen.findByText(/No catalogue programmes or schemes here; country research only./)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Immigration and work research" })).toBeInTheDocument();
    // AP-09.1 (D-132): research sections render their records only once opened, so open the section first.
    await user.click(await screen.findByText("Immigration routes"));
    expect(await screen.findByText("Synthetic study permit")).toBeInTheDocument();
    expect(screen.getByText(/Nothing here guarantees a job/)).toBeInTheDocument();
  });
});

describe("comparison", () => {
  it("adds research summary rows, with programmes lacking research shown as not captured", async () => {
    go("#/compare?ids=PRG-A,PRG-B");
    const table = await screen.findByRole("table");
    expect(within(document.body).getByText("Research evidence")).toBeInTheDocument();
    expect(within(table).getByText("GRE not stated")).toBeInTheDocument();
    expect(within(table).getByText("Discretionary or case-by-case")).toBeInTheDocument();
    expect(within(table).getByText("Possible duplicate record (kept separate until confirmed)")).toBeInTheDocument();
    const row = within(table).getByText("GRE (research evidence)").closest("tr")!;
    expect(within(row).getByText("Not captured")).toBeInTheDocument();
  });
});

