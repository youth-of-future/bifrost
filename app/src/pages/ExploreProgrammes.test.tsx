import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue, makeDataset, makeEvent } from "../tests/fixtures";

beforeEach(() => {
  window.location.hash = "#/programmes";
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () =>
        makeDataset([
          { id: "PRG-DE", name: "Data Science", institution: "Uni Berlin", country: "Germany", countries: ["Germany"] },
          { id: "PRG-IT", name: "Sports Engineering", institution: "Uni Milano", country: "Italy", countries: ["Italy"], verification: { researchStatus: "assessed", evidenceStatus: null, outstandingBlockers: null, supportingClaimIds: [] } },
          { id: "PRG-J", name: "Joint Robotics", institution: "Consortium", country: "Joint (coordinator Spain)", countries: ["Joint (coordinator Spain)"] },
        ]),
    }),
  );
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Explore programmes", () => {
  it("filters by country through the visible facet with counts and shows a removable chip", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByRole("status", { name: "" })).toBeTruthy();
    expect(screen.getByText("3 programmes")).toBeInTheDocument();

    const country = screen.getByRole("group", { name: "Country" });
    // the joint programme is its own option, never folded into Spain
    expect(within(country).getByRole("checkbox", { name: /Joint programme/ })).toBeInTheDocument();
    await user.click(within(country).getByRole("checkbox", { name: "Italy (1 programmes)" }));
    expect(window.location.hash).toContain("country=Italy");

    expect(screen.getByText("1 of 3 programmes")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sports Engineering" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Data Science" })).not.toBeInTheDocument();
    // counts are faceted: other countries keep their own count while Italy is selected
    expect(within(country).getByRole("checkbox", { name: "Germany (1 programmes)" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Remove filter: Italy" }));
    expect(screen.getByText("3 programmes")).toBeInTheDocument();
  });

  it("filters to programmes researched in depth with a toggle chip (pressed state exposed)", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    const chip = screen.getByRole("button", { name: "Researched in depth" });
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("1 of 3 programmes")).toBeInTheDocument();
  });

  it("names the filter that removed the most results in the empty state, and removes it in one click", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    await user.click(screen.getByRole("button", { name: "Researched in depth" }));
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "robotics");
    expect(screen.getByText("No programmes match these filters")).toBeInTheDocument();
    // removing "Researched in depth" brings back Joint Robotics (1), removing the search brings back Sports Engineering
    // (1): on a tie the later chip is named
    expect(screen.getByText(/“Researched in depth” removes the most: without it, 1 programme match/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove “Researched in depth”" }));
    expect(screen.getByText("1 of 3 programmes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("3 programmes")).toBeInTheDocument();
  });

  it("shows an empty state with a way to clear every filter", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "zzzz-no-match");
    expect(screen.getByText("No programmes match these filters")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByText("3 programmes")).toBeInTheDocument();
  });

  it("offers an accessible, sortable table view with country names in text", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    await user.click(screen.getByRole("radio", { name: "Table" }));
    expect(window.location.hash).toContain("view=table");
    const table = screen.getByRole("table", { name: /Programmes, 3 of 3 shown/ });
    const programmeHeader = within(table).getByRole("columnheader", { name: /Programme/ });
    expect(programmeHeader).toHaveAttribute("aria-sort", "none");
    await user.click(within(programmeHeader).getByRole("button"));
    expect(programmeHeader).toHaveAttribute("aria-sort", "ascending");
    const rowHeaders = within(table).getAllByRole("rowheader").map((th) => th.textContent);
    expect(rowHeaders[0]).toMatch(/^Data Science/);
    // the flag is decorative; the country name is in the text, and a joint programme says so
    expect(within(table).getByText("Germany")).toBeInTheDocument();
    expect(within(table).getByText(/Joint programme \(coordinator Spain\)/)).toBeInTheDocument();
    // unknown English stays "Not captured", never "no" or 0
    expect(within(table).getAllByText("Not captured").length).toBe(3);
  });
});

describe("Explore programmes: quick preview and compare (AP-09.1D)", () => {
  it("opens a quick preview from a row, keeps it in the URL, closes it on Escape and returns focus", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    const opener = screen.getByRole("button", { name: "Quick look: Sports Engineering" });
    await user.click(opener);
    expect(window.location.hash).toContain("preview=PRG-IT");
    const pane = screen.getByRole("complementary", { name: "Sports Engineering" });
    expect(opener).toHaveAttribute("aria-expanded", "true");
    expect(within(pane).getByRole("heading", { level: 2, name: "Sports Engineering" })).toHaveFocus();
    expect(within(pane).getByRole("link", { name: /Open full profile/ })).toHaveAttribute("href", "#/programmes/PRG-IT");
    // key facts only, unknowns stated as such; the facet rail gives way to a Filters button while the preview is open
    expect(within(pane).getByText("Tuition")).toBeInTheDocument();
    expect(within(pane).getAllByText("Not captured").length).toBeGreaterThan(0);
    expect(screen.queryByRole("group", { name: "Country" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Filters/ })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "Sports Engineering" })).not.toBeInTheDocument();
    expect(window.location.hash).not.toContain("preview=");
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Quick look: Sports Engineering" })).toHaveFocus());
    expect(screen.getByRole("group", { name: "Country" })).toBeInTheDocument();
  });

  it("restores a linked preview from the URL together with old filter parameters", async () => {
    window.location.hash = "#/programmes?country=Italy&depth=1&preview=PRG-IT";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByText("1 of 3 programmes")).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Sports Engineering" })).toBeInTheDocument();
    // the rail gives way to the preview; the applied filters stay visible as chips
    expect(screen.getByRole("button", { name: "Remove filter: Researched in depth" })).toBeInTheDocument();
  });

  it("collects up to four programmes for Compare in the URL and links to the existing Compare page", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    await user.click(screen.getByRole("button", { name: "Compare Data Science" }));
    expect(screen.getByText("Select one more to compare")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Compare Joint Robotics" }));
    expect(window.location.hash).toMatch(/compare=PRG-DE(%2C|,)PRG-J/);
    const tray = screen.getByRole("region", { name: "Compare selection" });
    expect(within(tray).getByRole("link", { name: "Compare 2 programmes" })).toHaveAttribute("href", "#/compare?ids=PRG-DE,PRG-J");
    expect(screen.getByRole("button", { name: "Compare Data Science" })).toHaveAttribute("aria-pressed", "true");
    // nothing is added to the shortlist by comparing
    expect(screen.queryByRole("button", { name: /^Shortlisted/ })).not.toBeInTheDocument();
  });
});

describe("Explore programmes: deadline ordering and remembered preferences (AP-07/08)", () => {
  it("orders by the soonest upcoming application deadline by default, puts undated programmes last, and remembers an explicit sort", async () => {
    const ds = makeDataset([
      { id: "PRG-DE", name: "Data Science", institution: "Uni Berlin", country: "Germany", countries: ["Germany"] },
      { id: "PRG-IT", name: "Sports Engineering", institution: "Uni Milano", country: "Italy", countries: ["Italy"] },
      { id: "PRG-J", name: "Joint Robotics", institution: "Consortium", country: "Spain", countries: ["Spain"] },
    ]);
    ds.deadlines = [
      makeEvent({ id: "DL-old", localDate: "2020-01-01", opportunityIds: ["PRG-DE"], obligation: "programme-admission" }),
      makeEvent({ id: "DL-it", localDate: "2030-02-01", opportunityIds: ["PRG-IT"], obligation: "programme-admission", roundFunding: "self-funded" }),
      makeEvent({ id: "DL-j", localDate: "2030-01-10", opportunityIds: ["PRG-J"], obligation: "programme-admission" }),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ds }));
    const user = userEvent.setup();
    const first = render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    const names = () => Array.from(document.querySelectorAll(".ap-programme__name")).map((h) => h.textContent);
    expect(screen.getByRole("combobox", { name: "Sort" })).toHaveValue("deadline");
    expect(names()).toEqual(["Joint Robotics", "Sports Engineering", "Data Science"]);
    expect(screen.getByText(/Programme admission · Self-funded round/)).toBeInTheDocument();
    expect(localStorage.getItem("ioe-sort-programmes")).toBeNull();

    await user.selectOptions(screen.getByRole("combobox", { name: "Sort" }), "name");
    expect(names()).toEqual(["Data Science", "Joint Robotics", "Sports Engineering"]);
    expect(localStorage.getItem("ioe-sort-programmes")).toBe("name");

    first.unmount();
    window.location.hash = "#/programmes";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByRole("combobox", { name: "Sort" })).toHaveValue("name");
    expect(names()).toEqual(["Data Science", "Joint Robotics", "Sports Engineering"]);
  });
});

describe("Explore programmes: university and funding filters (AP-03B)", () => {
  function useCatalogue(hash: string, dataset = makeCatalogue()) {
    window.location.hash = hash;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => dataset }));
  }

  it("filters by university through a searchable multi-select with programme counts", async () => {
    const user = userEvent.setup();
    useCatalogue("#/programmes");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    await user.click(screen.getByRole("button", { name: /^University/ }));
    const list = screen.getByRole("listbox", { name: "University" });
    expect(within(list).getAllByRole("option")).toHaveLength(3);
    expect(within(list).getByRole("option", { name: /Gamma consortium/ })).toHaveTextContent("Consortium or joint");
    await user.type(screen.getByRole("combobox", { name: /Filter university options/ }), "alpha");
    const alpha = within(list).getByRole("option", { name: /Alpha University/ });
    expect(alpha).toHaveTextContent("2");
    await user.keyboard("{Enter}{Escape}");
    expect(screen.getByText("2 of 4 programmes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter: Alpha University" })).toBeInTheDocument();
  });

  it("reads filters from the URL, keeps unknown coverage apart from no route, and ANDs with university", async () => {
    const user = userEvent.setup();
    useCatalogue("#/programmes?funding=none");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByText("1 of 4 programmes")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Delta Statistics" })).toBeInTheDocument();
    const fundingGroup = screen.getByRole("group", { name: "Funding coverage" });
    expect(within(fundingGroup).getByRole("checkbox", { name: /No linked funding route/ })).toBeChecked();
    await user.click(within(fundingGroup).getByRole("checkbox", { name: /Coverage not stated/ }));
    await user.click(within(fundingGroup).getByRole("checkbox", { name: /No linked funding route/ }));
    await user.click(within(fundingGroup).getByRole("checkbox", { name: /Partial tuition/ }));
    // unknown (Gamma) OR partial (Alpha, Beta): three programmes, each listed once
    expect(screen.getByText("3 of 4 programmes")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Alpha Data Science" })).toHaveLength(1);
    expect(window.location.hash).toContain("funding=unknown");
    // a programme whose only route has unknown coverage reads "Coverage not stated", never funded
    expect(screen.getAllByText("Coverage not stated").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /^University/ }));
    await user.click(within(screen.getByRole("listbox", { name: "University" })).getByRole("option", { name: /Beta University/ }));
    await user.keyboard("{Escape}");
    expect(screen.getByText("1 of 4 programmes")).toBeInTheDocument();
  });

  it("keeps zero-count options visible but dimmed", async () => {
    useCatalogue("#/programmes?country=Italy");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    const fundingGroup = screen.getByRole("group", { name: "Funding coverage" });
    const none = within(fundingGroup).getByRole("checkbox", { name: "No linked funding route (0 programmes)" });
    expect(none.closest("label")).toHaveAttribute("data-empty", "true");
  });

  it("explains contradictory selections without changing them, and offers ways out", async () => {
    const user = userEvent.setup();
    useCatalogue("#/programmes?funding=none&funded=1");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByText("Two filters exclude each other")).toBeInTheDocument();
    expect(screen.getByText("No programmes match these filters")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Has a funding route" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Remove filter: No linked funding route" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Turn off “Has a funding route”" }));
    expect(screen.getByText("1 of 4 programmes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("4 programmes")).toBeInTheDocument();
    expect(window.location.hash).toBe("#/programmes");
  });

  it("uses the same filtered set for list and table, and resets paging when filters change", async () => {
    const user = userEvent.setup();
    const many = makeCatalogue();
    many.programmes = Array.from({ length: 30 }, (_, i) => ({
      ...many.programmes[3],
      id: `PRG-${String(i).padStart(2, "0")}`,
      name: `Programme ${String(i).padStart(2, "0")}`,
      institution: i % 2 ? "Alpha University" : "Beta University",
      fundingLinkIds: [],
    }));
    many.institutions = [
      { name: "Alpha University", countries: ["Germany"], programmeIds: [] },
      { name: "Beta University", countries: ["Germany"], programmeIds: [] },
    ];
    useCatalogue("#/programmes", many);
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Explore programmes" });
    expect(screen.getByText("Showing 24 of 30")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show 6 more" }));
    expect(screen.queryByText(/Showing \d+ of 30/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^University/ }));
    await user.click(within(screen.getByRole("listbox", { name: "University" })).getByRole("option", { name: /Beta University/ }));
    await user.keyboard("{Escape}");
    expect(screen.getByText("15 of 30 programmes")).toBeInTheDocument();
    const cardTitles = screen.getAllByRole("heading", { level: 2 }).filter((h) => h.classList.contains("ap-programme__name")).map((h) => h.textContent);
    await user.click(screen.getByRole("radio", { name: "Table" }));
    const rows = within(screen.getByRole("table")).getAllByRole("rowheader").map((th) => th.querySelector(".ap-table__title")?.textContent);
    expect(rows).toEqual(cardTitles);
  });
});
