import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue } from "../tests/fixtures";
import type { ExplorerDataset } from "../types/explorer";

function stubFetch(dataset: ExplorerDataset) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => dataset }));
}

beforeEach(() => {
  // the real current date drives "upcoming" and day counts; only Date is faked so user events keep working
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 24, 10, 0, 0));
  localStorage.clear();
  stubFetch(makeCatalogue());
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openCalendar(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: "Deadline calendar" });
}

describe("Deadline calendar", () => {
  it("is a working page, no longer marked planned, and reachable on phones through the Workspace group", async () => {
    await openCalendar("#/calendar");
    const nav = within(screen.getByRole("navigation", { name: "Primary" }));
    expect(nav.getByRole("link", { name: "Calendar" })).not.toHaveTextContent(/planned/i);
    expect(screen.queryByText(/has not been built yet/i)).not.toBeInTheDocument();
    // AP-09.1D: the bottom bar switches groups; the Workspace tab stays marked while on Calendar,
    // and the group's sub-nav links straight to the page.
    const tabs = within(screen.getByRole("navigation", { name: "Primary (mobile)" }));
    expect(tabs.getByRole("link", { name: /Overview/ })).toHaveAttribute("aria-current", "true");
    const section = within(screen.getByRole("navigation", { name: "Workspace pages" }));
    expect(section.getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "#/calendar");
  });

  it("shows a Monday-first month with several deadlines a day and a +n more overflow", async () => {
    const user = userEvent.setup();
    await openCalendar("#/calendar?view=month&month=2027-01");
    expect(screen.getByRole("heading", { level: 2, name: "January 2027" })).toBeInTheDocument();
    const grid = screen.getByRole("table", { name: /Deadlines in January 2027/ });
    expect(within(grid).getAllByRole("columnheader")[0]).toHaveTextContent("Mon");
    const day = within(grid).getByRole("button", { name: "Friday 15 Jan 2027, 4 deadlines" });
    const cell = day.closest("td")!;
    expect(within(cell).getAllByRole("button", { name: /Alpha|Beta|Gamma/ })).toHaveLength(3);
    await user.click(within(cell).getByRole("button", { name: "Show all 4 deadlines on 15 Jan 2027" }));
    const panel = screen.getByRole("region", { name: "Friday 15 Jan 2027" });
    expect(within(panel).getAllByRole("listitem")).toHaveLength(4);
    expect(day).toHaveAttribute("aria-pressed", "true");
  });

  it("navigates across month and year boundaries and back to today", async () => {
    const user = userEvent.setup();
    await openCalendar("#/calendar?view=month&month=2027-01");
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByRole("heading", { level: 2, name: "December 2026" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next month" }));
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByRole("heading", { level: 2, name: "February 2027" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("heading", { level: 2, name: "December 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Thursday 24 Dec 2026, today/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("lists upcoming deadlines in the agenda, counted from today rather than the snapshot", async () => {
    const user = userEvent.setup();
    await openCalendar("#/calendar?view=agenda");
    expect(screen.getByText("1 earlier deadline is hidden.", { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText("Beta Analytics").length).toBeGreaterThan(0);
    // DL-cest (31 Dec 2026) is seven days away
    expect(screen.getAllByText("In 7 days").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No closing time published").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Show earlier deadlines" }));
    expect(screen.getAllByText("23 days ago").length).toBeGreaterThan(0);
  });

  it("filters with OR within and AND between filters, shows chips and resets", async () => {
    const user = userEvent.setup();
    await openCalendar("#/calendar?view=agenda&past=1");
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("10 deadlines");
    await user.click(screen.getByRole("button", { name: /^Funding round/ }));
    const list = screen.getByRole("listbox", { name: "Funding round" });
    const option = within(list).getByRole("option", { name: /Self-funded round/ });
    expect(option).toHaveTextContent("2");
    await user.click(option);
    await user.click(within(list).getByRole("option", { name: /Full-scholarship round/ }));
    await user.keyboard("{Escape}");
    expect(screen.getByText("3 of 10 deadlines")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Evidence" }));
    await user.click(within(screen.getByRole("listbox", { name: "Evidence" })).getByRole("option", { name: /Official sources conflict/ }));
    await user.keyboard("{Escape}");
    expect(screen.getByText("2 of 10 deadlines")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter: Funding round: Self-funded round" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Reset all filters" })[0]);
    expect(screen.getByText("10 deadlines")).toBeInTheDocument();
  });

  it("opens details with published and local times, the conflict and the sources", async () => {
    const user = userEvent.setup();
    await openCalendar("#/calendar?view=agenda&event=DL-x15");
    const dialog = await screen.findByRole("dialog", { name: "Application deadline" });
    expect(within(dialog).getByText("Unresolved conflict between official sources")).toBeInTheDocument();
    expect(within(dialog).getByText("15 Apr 2027, 15:00 Helsinki time (as stated)")).toBeInTheDocument();
    expect(within(dialog).queryByText(/Cairo time/)).toBeNull();
    expect(within(dialog).getByText(/^15 Apr 2027, \d\d:\d\d \(/)).toBeInTheDocument(); // the viewer's own zone
    expect(within(dialog).getByRole("link", { name: /example\.org/ })).toHaveAttribute("href", "https://example.org/admissions");
    await user.click(within(dialog).getByRole("button", { name: /Open the other date \(14 Apr 2027, 15:00 EEST\)/ }));
    await waitFor(() => expect(within(dialog).getByText("14 Apr 2027, 15:00 EEST")).toBeInTheDocument());
  });

  it("keeps a date-only deadline without a time and an unrecognised zone unconverted", async () => {
    await openCalendar("#/calendar?view=agenda&event=DL-et");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("1 Feb 2027, 12:00 ET")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Not converted.")).toHaveLength(1); // "Your time" only: no Cairo row since REL-01
    expect(within(dialog).getByText(/cannot be matched to a known offset/)).toBeInTheDocument();
  });

  it("qualifies a zone the source itself flags, without correcting it", async () => {
    await openCalendar("#/calendar?view=agenda&event=DL-cest");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/zone wording is qualified: “as stated; likely page error for CET”/)).toBeInTheDocument();
    expect(within(dialog).getByText(/^31 Dec 2026, \d\d:\d\d \(/)).toBeInTheDocument();
  });

  it("exports the upcoming filtered deadlines as an .ics file only when asked", async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), "blob:test"), revokeObjectURL: () => {} }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await openCalendar("#/calendar?view=agenda&round=self-funded");
    expect(blobs).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Export 2 upcoming (.ics)" }));
    expect(blobs).toHaveLength(1);
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blobs[0]);
    });
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(text).toContain("UID:DL-x14@application-planner.local");
    expect(click).toHaveBeenCalledTimes(1);
  });
});
