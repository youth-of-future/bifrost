// AP-07/08 flows with a synthetic catalogue and synthetic planner records only (no real applicant data).
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue13 } from "../tests/fixtures";
import { PlannerStore } from "../planner/store";
import { newEnglishEvidence, newShortlistEntry } from "../planner/records";
import type { CountryFact, ExplorerDataset } from "../types/explorer";

const ev = (claimId: string) => ({ tier: "current-official", status: "verified", class: "confirmed" as const, verifiedOn: "2026-11-27", sourceUrl: "https://example.org/rule", claimId });
const fact = (claimId: string, topic: CountryFact["topic"], attribute: string, text: string): CountryFact => ({
  ...ev(claimId),
  attribute,
  topic,
  recordId: "IMM-T1",
  text,
  period: "2026",
  appliesTo: null,
  amount: null,
  currency: null,
  unit: null,
});

function catalogue(): ExplorerDataset {
  const ds = makeCatalogue13();
  ds.schemaVersion = "1.4";
  const a = ds.programmes.find((p) => p.id === "PRG-A")!;
  a.sports = {
    relevance: "technical-pathway",
    category: "A",
    subcategories: ["C8", "C3", "C4"],
    segments: {
      orientation: "Core data science; not sport-specific.",
      pathway: "A partner institute hosts football tracking research.",
      evidenceType: "Named institute; no placement guaranteed.",
      groupsLabs: null,
      industryEvidence: "A partner's football project; access for this programme not established.",
      dissertationInternship: "30 ECTS thesis; no entitlement to partner supervision.",
    },
    limitation: "Research groups, past theses and past collaborations are research context only: they do not guarantee supervision, topics, data access, placements or employment.",
    source: "DOT-05",
    originalText: "Sports research pathway (DOT-05; D-57 category A; subcategories C8; C3; C4). Orientation: Core data science; not sport-specific. Pathway: ...",
    ...ev("CLM-SP1"),
  };
  const b = ds.programmes.find((p) => p.id === "PRG-B")!;
  b.sports = { relevance: "lead", category: null, subcategories: [], segments: null, limitation: null, source: "catalogue track", originalText: null };
  ds.programmes.push({
    ...ds.programmes.find((p) => p.id === "PRG-D")!,
    id: "PRG-E",
    name: "Epsilon Joint Master",
    institution: "Epsilon consortium",
    country: "Joint (multi-country)",
    countries: ["Germany", "Italy"],
    mobility: [
      { institution: "Alpha University", country: "Germany", role: "mandatory", stage: "Semester 1", notes: null },
      { institution: "Beta University", country: "Italy", role: "mandatory", stage: "Semester 2", notes: null },
    ],
  });
  ds.countryProfiles = [
    {
      name: "Germany",
      records: [{ id: "IMM-T1", type: "immigration_route", typeLabel: "Visa or pre-arrival procedure", name: "Student residence permit (synthetic)", authority: "Federal law", verificationStatus: "verified", factCount: 2 }],
      topics: {
        funds: [fact("CLM-CF1", "funds", "proof_of_funds", "Blocked account of EUR 11,904 per year (synthetic).")],
        work: [fact("CLM-CW1", "work", "work_rights_during_study", "140 full days or 280 half days per year (synthetic).")],
      },
      verifiedRange: ["2026-11-27", "2026-11-27"],
    },
    { name: "Australia", records: [{ id: "IMM-T2", type: "immigration_route", typeLabel: "Visa or pre-arrival procedure", name: "Synthetic route", authority: null, verificationStatus: "unverified", factCount: 0 }], topics: {}, verifiedRange: null },
  ];
  return ds;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 26, 9, 0, 0));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => catalogue() }));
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

async function seed(records: { store: "shortlist" | "englishEvidence"; record: { id: string } }[]) {
  const s = new PlannerStore();
  await s.init();
  await s.apply(records.map((r) => ({ type: "put" as const, store: r.store, record: r.record })));
  s.close();
}

describe("AP-08 countries", () => {
  it("lists countries with verified facts or an explicit gap, and keeps multi-country programmes apart", async () => {
    go("#/countries");
    await screen.findByRole("heading", { level: 1, name: "Countries" });
    expect(within(document.body).getByText(/2 verified country facts/)).toBeInTheDocument();
    expect(within(document.body).getAllByText("No country research captured yet").length).toBeGreaterThan(0);
    // PRG-E spans Germany and Italy: never counted as a German or Italian programme
    expect(within(document.body).getAllByText(/\+1 multi-country programme with a study location here/).length).toBe(2);
    // the disclaimer states there is no ranking; no score or "best" wording appears
    expect(screen.getByText(/Nothing here ranks countries/)).toBeInTheDocument();
    expect(screen.queryByText(/best country|top country|score/i)).not.toBeInTheDocument();
  });

  it("opens a country profile with topic sections, sources and gaps", async () => {
    go("#/countries/Germany");
    expect(await screen.findByRole("heading", { level: 2, name: "Proof of funds" })).toBeInTheDocument();
    expect(screen.getByText("Blocked account of EUR 11,904 per year (synthetic).")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Work rights during study" })).toBeInTheDocument();
    // core topics without statements are listed as gaps, never as "none"
    expect(screen.getByText(/Post-study options: no verified statement recorded/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Epsilon Joint Master" })).toBeInTheDocument();
    expect(screen.getByText(/a consortium programme is not assigned to one country/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing here guarantees a job/)).toBeInTheDocument();
  });

  it("lists the profile's sections in an on-page contents that keeps the route (AP-09.1, D-132)", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/countries/Germany");
    const nav = await screen.findByRole("navigation", { name: "On this page" });
    const funds = within(nav).getByRole("link", { name: /Proof of funds, 1 statement/ });
    expect(funds).toHaveAttribute("href", "#/countries/Germany#topic-funds");
    expect(within(nav).getByRole("link", { name: "At a glance" })).toHaveAttribute("href", "#/countries/Germany#country-overview");
    expect(document.getElementById("topic-funds")).toBeInTheDocument();
    // official-source statements say so next to their evidence link
    expect(within(document.getElementById("topic-funds")!).getByText("Official source checked")).toBeInTheDocument();
    await user.click(funds);
    expect(window.location.hash).toBe("#/countries/Germany#topic-funds");
    expect(screen.getByRole("heading", { level: 2, name: "Proof of funds" })).toHaveFocus();
  });

  it("compares countries side by side with unknowns marked, through public names only in the URL", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/countries");
    await screen.findByRole("heading", { level: 1, name: "Countries" });
    const compareButtons = screen.getAllByRole("button", { name: /^Compare / });
    await user.click(compareButtons[0]);
    await user.click(screen.getAllByRole("button", { name: /^Compare / })[0]);
    const table = await screen.findByRole("table", { name: "Country comparison" });
    expect(within(table).getAllByText("Not captured").length).toBeGreaterThan(0);
    expect(window.location.hash).toMatch(/compare=/);
    expect(window.location.hash).not.toMatch(/@|score/);
  });
});

describe("country links on a programme profile", () => {
  it("links each study location to its country page, without links for joint labels", async () => {
    go("#/programmes/PRG-E");
    await screen.findByRole("heading", { level: 1, name: "Epsilon Joint Master" });
    const locations = screen.getByRole("list", { name: "Study locations" });
    expect(within(locations).getByRole("link", { name: /Germany/ })).toHaveAttribute("href", "#/countries/Germany");
    expect(within(locations).getByRole("link", { name: /Italy/ })).toHaveAttribute("href", "#/countries/Italy");
    expect(screen.queryByRole("link", { name: /Joint/ })).not.toBeInTheDocument();
  });
});

describe("sports relevance", () => {
  it("filters by sports relevance from DOT-05 classifications and shows the structured research section", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    const first = go("#/programmes");
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getAllByText("Sports research pathway").length).toBeGreaterThan(0); // card tag
    await user.click(screen.getByText("All filters"));
    expect(screen.getByText(/sports review classified 1 programmes/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Sports relevance/ }));
    await user.click(within(screen.getByRole("listbox", { name: "Sports relevance" })).getByRole("option", { name: /Technical degree with a documented sports research pathway/ }));
    expect(screen.getAllByText(/1 of 5 programmes/).length).toBeGreaterThan(0);
    expect(document.querySelectorAll(".ap-programme__name").length).toBe(1);

    first.unmount();
    go("#/programmes/PRG-A?tab=relevance");
    const panel = await screen.findByRole("region", { name: "Sports relevance" });
    expect(within(panel).getByText("A partner's football project; access for this programme not established.")).toBeInTheDocument();
    expect(within(panel).getByText("Football analytics and technology")).toBeInTheDocument();
    expect(within(panel).getByText(/do not guarantee supervision/)).toBeInTheDocument();
    expect(within(panel).getByText("Original sports review statement")).toBeInTheDocument();
  });

  it("shows a summarised DOT-05 statement as the documented pathway, without verbatim segments (AP-09 option B)", async () => {
    const ds = catalogue();
    const a = ds.programmes.find((p) => p.id === "PRG-A")!;
    a.sports = { ...a.sports!, segments: null, textBasis: "public-summary", originalText: "Synthetic public summary of the DOT-05 pathway; no right to partner supervision." };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ds }));
    go("#/programmes/PRG-A?tab=relevance");
    const panel = await screen.findByRole("region", { name: "Sports relevance" });
    expect(within(panel).getByRole("heading", { level: 3, name: "Documented pathway (public summary)" })).toBeInTheDocument();
    expect(within(panel).getByText("Synthetic public summary of the DOT-05 pathway; no right to partner supervision.")).toBeInTheDocument();
    expect(within(panel).getByText(/Public summary of a longer source passage/)).toBeInTheDocument();
    // no verbatim segment rows and no second copy of the statement
    expect(within(panel).queryByText("A partner's football project; access for this programme not established.")).not.toBeInTheDocument();
    expect(within(panel).queryByText(/Original sports review statement|Sports review statement \(public summary\)/)).not.toBeInTheDocument();
    expect(within(panel).getByText(/do not guarantee supervision/)).toBeInTheDocument();
  });
});

describe("private English review", () => {
  it("reviews recorded evidence against structured rules, and treats an MOI certificate as needing individual review", async () => {
    await seed([{ store: "englishEvidence", record: newEnglishEvidence({ kind: "moi-certificate", title: "MOI letter (synthetic)" }) }]);
    go("#/programmes/PRG-A?tab=english");
    const panel = await screen.findByRole("region", { name: "My English review (private)" });
    expect(within(panel).getByText("Conditional waiver or individual review required")).toBeInTheDocument();
    expect(within(panel).getByText(/never an automatic exemption/)).toBeInTheDocument();
    expect(window.location.hash).not.toMatch(/MOI|moi-certificate/);
  });
});

describe("scholarship affordability scenarios", () => {
  it("computes a remaining gap from entered amounts, labels a potential award and never treats unknown as zero", async () => {
    await seed([{ store: "shortlist", record: newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha Data Science" }) }]);
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/finances?tab=scenarios");
    const card = await screen.findByRole("article", { name: "Scenario: Scenario 1" });
    expect(within(card).getByText(/Remaining gap cannot be calculated/)).toBeInTheDocument();
    const fill = async (label: string, value: string) => {
      const input = within(card).getByLabelText(label, { exact: true });
      await user.clear(input);
      await user.type(input, value);
    };
    await fill("Tuition (EUR)", "1000");
    await fill("Study duration (months)", "12");
    await fill("Living costs per month (EUR)", "500");
    await fill("Application fees (EUR)", "0");
    await fill("Other one-time costs (EUR)", "0");
    await user.selectOptions(within(card).getByLabelText("Tuition waiver", { exact: true }), "percent");
    await fill("Waiver (%)", "50");
    await fill("Stipend per month (EUR)", "300");
    await fill("Stipend duration (months)", "10");
    await fill("One-time award components (EUR)", "0");
    // costs 1000 + 6000 = 7000; funding 500 + 3000 = 3500
    expect(within(card).getByText(/Remaining gap:/)).toBeInTheDocument();
    expect(within(card).getAllByText("EUR 3,500.00").length).toBeGreaterThan(0);
    expect(within(card).getByText("Potential scholarship: not awarded")).toBeInTheDocument();
    expect(within(card).getByText(/Without the award \(self-funded\)/)).toBeInTheDocument();
  });
});

describe("compare: differences only and unknown markers", () => {
  it("hides identical rows on request and marks unknown values distinctly", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/compare?ids=PRG-A,PRG-B");
    const table = await screen.findByRole("table", { name: "Programme comparison" });
    expect(within(table).getAllByText("Not captured").length).toBeGreaterThan(0);
    const before = within(table).getAllByRole("rowheader").length;
    await user.click(screen.getByLabelText("Show only rows that differ"));
    const after = within(screen.getByRole("table", { name: "Programme comparison" })).getAllByRole("rowheader").length;
    expect(after).toBeLessThan(before);
    expect(window.location.hash).toMatch(/diff=1/);
  });

  it("names each attribute section as a row group header in the table", async () => {
    go("#/compare?ids=PRG-A,PRG-B");
    const table = await screen.findByRole("table", { name: "Programme comparison" });
    for (const name of ["Identity", "Academic", "English", "Fees and costs (each in its own currency)", "Funding", "Deadlines and documents"]) {
      expect(within(table).getByRole("rowheader", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("region", { name: "Programme comparison, scrollable" })).toHaveAttribute("tabindex", "0");
  });

  it("stacks values per attribute on narrow screens, keeping unknown markers, sections and remove controls", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width"), media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/compare?ids=PRG-A,PRG-B");
    const region = await screen.findByRole("region", { name: "Programme comparison" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(region).getByRole("heading", { level: 2, name: "Identity" })).toBeInTheDocument();
    expect(within(region).getByRole("heading", { level: 2, name: "Fees and costs (each in its own currency)" })).toBeInTheDocument();
    expect(within(region).getAllByText("Not captured").length).toBeGreaterThan(0);
    expect(within(region).getByRole("list", { name: "Programmes being compared" })).toBeInTheDocument();
    const removes = within(region).getAllByRole("button", { name: /^Remove .+ from comparison$/ });
    expect(removes).toHaveLength(2);
    await user.click(removes[1]);
    expect(window.location.hash).toMatch(/ids=PRG-A(&|$)/);
  });
});
