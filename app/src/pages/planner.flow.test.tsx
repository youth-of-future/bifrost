// AP-04/05/06 page flows with a synthetic catalogue and synthetic planner records only.
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue13 } from "../tests/fixtures";
import { PlannerStore } from "../planner/store";
import { newReferee, newRefereeRequest, newShortlistEntry, newTask } from "../planner/records";
import { buildBackup } from "../planner/backup";
import { emptyPlannerData } from "../planner/types";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 26, 9, 0, 0));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => makeCatalogue13() }));
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function seed(records: { store: "shortlist" | "tasks" | "referees" | "refereeRequests"; record: { id: string } }[]) {
  const s = new PlannerStore();
  await s.init();
  await s.apply(records.map((r) => ({ type: "put" as const, store: r.store, record: r.record })));
  s.close();
}

const go = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};

describe("new user", () => {
  it("starts with an empty planner and an onboarding card, never pre-filled", async () => {
    go("#/");
    expect(await screen.findByRole("heading", { name: "Start your own planner" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Official dates for your opportunities" })).not.toBeInTheDocument();
  });
  it("shows empty states on personal pages", async () => {
    go("#/applications");
    expect(await screen.findByText("No applications recorded")).toBeInTheDocument();
  });
});

describe("discovery to application", () => {
  it("shortlists from a profile, starts an application and records a stage change, keeping personal data out of the URL", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/programmes/PRG-A");
    expect(await screen.findByRole("heading", { level: 1, name: "Alpha Data Science" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "English" }));
    expect(screen.getByText("Not accepted: IELTS General Training")).toBeInTheDocument();
    expect(screen.getByText(/An English-medium degree is not an automatic exemption/)).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Shortlist Alpha Data Science" }));
    expect(await screen.findByRole("button", { name: "Shortlisted Alpha Data Science" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "My plan" }));
    await user.click(await screen.findByRole("button", { name: "Start an application record" }));
    // AP-09.1D: the one-page profile stays mounted while the lazy application route loads, and each failed role query
    // over it costs more than over the old tab panel; under full-suite contention this wait alone is given 10 s.
    expect(await screen.findByRole("heading", { name: "Preparation readiness" }, { timeout: 10000 })).toBeInTheDocument();
    expect(window.location.hash).toMatch(/^#\/applications\/[0-9a-f-]{36}$/);
    await user.selectOptions(screen.getByRole("combobox", { name: "Stage" }), "preparing");
    expect(await screen.findByText("Stage changed to Preparing.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Requirements/ }));
    await user.click(screen.getByRole("checkbox", { name: /CV \(required\)/ }));
    await user.click(screen.getByRole("button", { name: /Add 1 selected/ }));
    expect(await screen.findByText("1 requirement(s) added.")).toBeInTheDocument();
    expect(screen.getByText(/0 of 1 preparation items you recorded are ready/)).toBeInTheDocument();
    // AP-07.1: this end-to-end flow (two lazy routes, IndexedDB writes, eight interactions) takes ~1.4 s alone but ~3.6 s
    // when 25 jsdom files run in parallel, close to vitest's default 5 s per-test limit. Only the time limit is raised;
    // every assertion is unchanged.
    // MVP closure: with 26 files in parallel the lazy application route (after the IndexedDB write) sometimes needs more
    // than Testing Library's default 1 s wait; that single wait is given 5 s. The full suite passes unchanged with 2
    // workers, confirming CPU contention rather than a defect. The assertion itself is unchanged.
  }, 15000);
});

describe("compare and scholarships", () => {
  it("compares two programmes side by side without ranking or converting", async () => {
    go("#/compare?ids=PRG-A,PRG-B");
    const table = await screen.findByRole("table", { name: "Programme comparison" });
    expect(within(table).getByRole("link", { name: "Alpha Data Science" })).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: "Beta Analytics" })).toBeInTheDocument();
    expect(within(table).getByText("EUR 1500 per semester (non-EU)")).toBeInTheDocument();
    expect(within(table).queryByText(/rank|score|best match|recommended/i)).not.toBeInTheDocument();
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3); // attribute + two programmes, no score column
  });
  it("lists unlinked schemes once and filters by programme link", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/scholarships");
    expect(await screen.findByRole("link", { name: "Unlinked Mobility Grant" })).toBeInTheDocument();
    expect(screen.getByText("2 schemes")).toBeInTheDocument();
    await user.click(screen.getByText("All filters"));
    await user.click(screen.getByRole("button", { name: /^Programme link/ }));
    await user.click(within(screen.getByRole("listbox", { name: "Programme link" })).getByRole("option", { name: /Not linked/ }));
    expect(screen.getByText("1 of 2 schemes")).toBeInTheDocument();
  });
});

describe("catalogue updates", () => {
  it("keeps a shortlist entry whose programme left the catalogue and flags it", async () => {
    await seed([{ store: "shortlist", record: newShortlistEntry({ opportunityId: "PRG-GONE", kind: "programme", labelSnapshot: "Retired Programme" }) }]);
    go("#/shortlist");
    expect(await screen.findByText("Retired Programme")).toBeInTheDocument();
    expect(screen.getByText(/No longer in the catalogue \(PRG-GONE\); kept/)).toBeInTheDocument();
  });
});

describe("browser-review regressions", () => {
  it("renders every English route when one claim states two routes of the same type, without a React key clash", async () => {
    const ds = makeCatalogue13();
    ds.programmes.find((p) => p.id === "PRG-A")!.english!.alternatives = [
      { type: "exemption", conditions: "Route A: synthetic condition one", claimIds: ["CLM-E9"] },
      { type: "exemption", conditions: "Route B: synthetic condition two", claimIds: ["CLM-E9"] },
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ds }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/programmes/PRG-A");
    await screen.findByRole("heading", { level: 1, name: "Alpha Data Science" });
    await user.click(within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "English" }));
    expect(screen.getByText(/Route A: synthetic condition one/)).toBeInTheDocument();
    expect(screen.getByText(/Route B: synthetic condition two/)).toBeInTheDocument();
    expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    errors.mockRestore();
  });
  it("says what is due next to each official date in the Overview planner widget", async () => {
    await seed([{ store: "shortlist", record: newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha Data Science" }) }]);
    go("#/");
    const region = await screen.findByRole("region", { name: "Official dates for your opportunities" });
    const row = (await within(region).findByText("Programme admission · General admission")).closest("li")!;
    expect(within(row).getByText(/15 Jan 2027/)).toBeInTheDocument();
  });
});

describe("referees and tasks", () => {
  it("keeps an owner-confirmed submission distinct from a verified receipt and never invents a submission date", async () => {
    const r1 = newReferee({ name: "Synthetic Referee One", category: "academic" });
    const r2 = newReferee({ name: "Synthetic Referee Two", category: "professional" });
    await seed([
      { store: "referees", record: r1 },
      { store: "referees", record: r2 },
      { store: "refereeRequests", record: newRefereeRequest({ refereeId: r1.id, status: "submission-owner-confirmed" }) },
      { store: "refereeRequests", record: newRefereeRequest({ refereeId: r2.id, status: "receipt-verified", submittedOn: "2026-12-05" }) },
    ]);
    go("#/referees");
    const confirmed = await screen.findByText("Submission confirmed by you (receipt not verified)", { selector: ".ap-status *, .ap-status" });
    const one = confirmed.closest("li")!;
    expect(within(one).getByText("Synthetic Referee One")).toBeInTheDocument();
    expect(within(one).getByText(/submission date not recorded/)).toBeInTheDocument();
    const verified = screen.getByText("Submission receipt verified", { selector: ".ap-status *, .ap-status" }).closest("li")!;
    expect(within(verified).getByText("Synthetic Referee Two")).toBeInTheDocument();
    expect(within(verified).getByText(/submitted 5 Dec 2026/)).toBeInTheDocument();
  });
  it("marks a task done and reopens it, recording the change", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    await seed([{ store: "tasks", record: newTask({ title: "Synthetic transcript request", dueDate: "2027-01-08" }) }]);
    go("#/tasks");
    const box = await screen.findByRole("checkbox", { name: /Synthetic transcript request/ });
    await user.click(box);
    expect(await screen.findByText("Marked done.")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Synthetic transcript request/ })).not.toBeInTheDocument(); // moved out of the open list
    await user.click(screen.getByRole("button", { name: "Show 1 completed or dropped" }));
    await user.click(screen.getByRole("checkbox", { name: /Synthetic transcript request/, checked: true }));
    expect(await screen.findByText("Reopened.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Synthetic transcript request/, checked: false })).toBeInTheDocument();
  });
});

describe("calendar personal mode", () => {
  it("shows the user's own dates distinctly and offers a separate private export", async () => {
    await seed([{ store: "tasks", record: newTask({ title: "Synthetic statement draft", kind: "target", dueDate: "2027-01-10" }) }]);
    go("#/calendar?view=agenda");
    expect(await screen.findByText("Synthetic statement draft")).toBeInTheDocument();
    expect(screen.getByText("My preparation target")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "My dates (private .ics)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export \d+ upcoming \(\.ics\)/ })).toBeInTheDocument();
  });
});

describe("backup and restore UI", () => {
  it("rejects a tampered backup and leaves the planner unchanged", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    const data = emptyPlannerData();
    data.tasks = [newTask({ title: "Synthetic task" })];
    const file = await buildBackup(data, { catalogueSnapshot: "2026-12-24" });
    const tampered = JSON.stringify({ ...file, stores: { ...file.stores, tasks: [{ ...(file.stores.tasks[0] as object), title: "Changed" }] } });
    go("#/settings/backup");
    await screen.findByRole("heading", { name: "Restore from a backup" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, new File([tampered], "planner-backup.json", { type: "application/json" }));
    expect(await screen.findByText(/integrity check failed/)).toBeInTheDocument();
    expect(screen.getByText("Your current planner data is unchanged.")).toBeInTheDocument();
  });
  it("previews a valid backup and merges it in one step", async () => {
    const user = userEvent.setup({ advanceTimers: () => {} });
    const data = emptyPlannerData();
    data.tasks = [newTask({ title: "Synthetic task" })];
    const file = await buildBackup(data, { catalogueSnapshot: "2026-12-24" });
    go("#/settings/backup");
    await screen.findByRole("heading", { name: "Restore from a backup" });
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, new File([JSON.stringify(file)], "b.json", { type: "application/json" }));
    expect(await screen.findByText(/Integrity check passed/)).toBeInTheDocument();
    expect(screen.getByText(/1 new, 0 identical, 0 different, 0 likely duplicate/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Merge records" }));
    expect(await screen.findByText(/Merged: 1 record\(s\) written/)).toBeInTheDocument();
  });
});
