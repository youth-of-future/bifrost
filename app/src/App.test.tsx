import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { makeCatalogue, makeDataset, makeEvent } from "./tests/fixtures";
import type { ExplorerDataset } from "./types/explorer";

function stubFetch(dataset: ExplorerDataset) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => dataset,
    }),
  );
}

beforeEach(() => {
  window.location.hash = "#/";
  localStorage.clear();
  stubFetch(makeDataset([{ id: "PRG-A", name: "Alpha Programme" }]));
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const primaryNav = () => within(screen.getByRole("navigation", { name: "Primary" }));

describe("App navigation", () => {
  it("renders the Overview page by default", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
  });

  it("says on every page that the catalogue is a snapshot to confirm at the official source (REL-01)", async () => {
    render(<App />);
    expect(await screen.findByText(/research snapshot, not an official source/)).toBeInTheDocument();
    expect(screen.getByText(/saved only in this browser\.$/)).toBeInTheDocument();
  });

  it("navigates to Explore programmes via the sidebar link", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    await user.click(primaryNav().getByRole("link", { name: "Programmes" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Explore programmes" })).toBeInTheDocument();
  });

  it("routes every navigation section to a working page (no placeholder remains after AP-06)", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    expect(primaryNav().queryByText(/planned/i)).not.toBeInTheDocument();
    await user.click(primaryNav().getByRole("link", { name: "Scholarships" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Explore scholarships" })).toBeInTheDocument();
    expect(screen.queryByText(/has not been built yet/i)).not.toBeInTheDocument();
    await user.click(primaryNav().getByRole("link", { name: "Shortlist" }));
    expect(await screen.findByRole("heading", { level: 1, name: "My shortlist" })).toBeInTheDocument();
    expect(await screen.findByText("Your shortlist is empty")).toBeInTheDocument();
  });

  it("shows a not-found page for an unknown route instead of a blank screen", async () => {
    window.location.hash = "#/no-such-page";
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Overview" })).toBeInTheDocument();
  });

  it("keeps the private-file import out of the header and offers it under Data & privacy", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("button", { name: /import|load personal/i })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("navigation", { name: "Settings" })).getByRole("link", { name: "Data & privacy" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Data & privacy" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load personal file" })).toBeInTheDocument();
  });
});

describe("App shell controls", () => {
  it("collapses the sidebar to an icon rail and remembers the choice", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(container.querySelector(".ap-shell")).toHaveAttribute("data-nav", "collapsed");
    // Collapsed links keep an accessible name.
    expect(primaryNav().getByRole("link", { name: "Scholarships" })).toBeInTheDocument();
    expect(localStorage.getItem("ap-nav-collapsed")).toBe("true");
    unmount();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("folds a sidebar group, keeps its links out of the tab order, and remembers the choice (AP-09.1D)", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const toggle = primaryNav().getByRole("button", { name: "Apply" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toHaveAttribute("inert");
    expect(JSON.parse(localStorage.getItem("ap-nav-folded")!)).toEqual(["apply"]);
    unmount();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    expect(primaryNav().getByRole("button", { name: "Apply" })).toHaveAttribute("aria-expanded", "false");
    localStorage.removeItem("ap-nav-folded");
  });

  it("switches theme from the header control", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const header = screen.getByRole("banner");
    await user.click(within(header).getByRole("radio", { name: "Dark theme" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(within(header).getByRole("radio", { name: "Dark theme" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("Overview", () => {
  it("shows catalogue counts from data and never fabricates missing sections", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    // schema 1.0 fixture: no scholarships / funding links / deadline calendar sections
    // AP-09.1D: the catalogue section appears once browser storage has opened
    expect(await screen.findByText("This snapshot has no deadline calendar.")).toBeInTheDocument();
    expect(screen.getByText("This snapshot has no funding links.")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Not in this snapshot").length).toBe(2);
  });

  it("lists upcoming catalogue deadlines with an evidence status in words", async () => {
    const dataset = makeDataset([{ id: "PRG-A", name: "Alpha Programme", institution: "Alpha University" }]);
    dataset.schemaVersion = "1.1";
    dataset.scholarships = [];
    dataset.fundingLinks = [
      { id: "MAP-1", scholarshipId: "SCH-1", programmeId: "PRG-A", coverage: "full-cost", applicationRoute: "x", academicYear: null, fundingStatus: null, restrictions: null, uncertainty: null, deadlineClaimId: null },
      { id: "MAP-2", scholarshipId: "SCH-2", programmeId: "PRG-A", coverage: "unknown", applicationRoute: "x", academicYear: null, fundingStatus: null, restrictions: null, uncertainty: null, deadlineClaimId: null },
    ];
    dataset.deadlines = [
      {
        id: "EVT-1", kind: "application", localDate: "2999-01-15", localTime: null, timeZone: null, cairo: null, cairoNote: null,
        dateOnly: true, class: "unconfirmed", roundFunding: null, intake: null, description: "", sourceUrl: null, sourceUrls: [],
        evidence: [], opportunityIds: ["PRG-A"], claimIds: ["CLM-1"],
      },
    ];
    stubFetch(dataset);
    render(<App />);
    expect(await screen.findByText("Alpha Programme")).toBeInTheDocument();
    expect(screen.getByText("Unconfirmed")).toBeInTheDocument();
    expect(screen.getByText("No closing time published")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /Funding relationships by coverage, 2 relationships in total/ })).toBeInTheDocument();
  });
});

describe("Overview dashboard (AP-03B)", () => {
  afterEach(() => vi.useRealTimers());

  function catalogueWithExtraDeadlines() {
    const ds = makeCatalogue();
    for (let i = 0; i < 4; i++) {
      ds.deadlines!.push(makeEvent({ id: `DL-extra-${i}`, localDate: `2027-05-0${i + 1}`, opportunityIds: ["PRG-B"], claimIds: [`CLM-E${i}`] }));
    }
    return ds; // 14 events, 13 upcoming from 24 Dec 2026
  }

  it("shows six dynamic KPIs, at most ten upcoming deadlines and a working calendar link", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 24, 9, 0, 0));
    stubFetch(catalogueWithExtraDeadlines());
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const band = await screen.findByRole("region", { name: "Catalogue at a glance" });
    for (const [label, value] of [["Programmes", "4"], ["Institutions", "3"], ["Scholarships", "1"], ["Funding relationships", "4"], ["Researched in depth", "1"]]) {
      expect(within(band).getByText(label).closest(".ap-stat")).toHaveTextContent(value);
    }
    expect(within(band).getByText("of 4 programmes (25%)")).toBeInTheDocument();
    const panel = screen.getByRole("region", { name: "Next catalogue deadlines" });
    expect(within(panel).getByText("The 10 soonest of 13 upcoming dates, as published by each source.")).toBeInTheDocument();
    expect(within(panel).getAllByRole("listitem")).toHaveLength(10);
    expect(within(panel).getByRole("link", { name: "View calendar" })).toHaveAttribute("href", "#/calendar?view=agenda");
  });

  it("counts upcoming deadlines from the real current date, not the snapshot date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 20, 9, 0, 0)); // snapshot is 24 Dec 2026
    stubFetch(makeCatalogue());
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const panel = await screen.findByRole("region", { name: "Next catalogue deadlines" });
    // 15 Jan and earlier have passed; 1 Feb, 1 Mar, 14 Apr and 15 Apr remain
    expect(within(panel).getByText("The 4 soonest of 4 upcoming dates, as published by each source.")).toBeInTheDocument();
    expect(within(panel).getByText("In 12 days")).toBeInTheDocument();
    expect(within(panel).getAllByText("Sources conflict")).toHaveLength(2);
  });

  it("opens Programmes filtered to a coverage category from the chart, counting programmes once", async () => {
    const user = userEvent.setup();
    stubFetch(makeCatalogue());
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Overview" });
    const chart = await screen.findByRole("table", { name: /Funding relationships by coverage, 4 relationships in total/ });
    const link = within(chart).getByRole("link", { name: /^Partial tuition\s*, show 2 programmes with this coverage$/ });
    expect(link).toHaveAttribute("href", "#/programmes?funding=partial-tuition");
    await user.click(link);
    expect(await screen.findByRole("heading", { level: 1, name: "Explore programmes" })).toBeInTheDocument();
    expect(screen.getByText("2 of 4 programmes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter: Partial tuition" })).toBeInTheDocument();
  });
});
