// AP-09 private readiness workspace flows. Synthetic records only; fake-indexeddb gives each test a fresh database.
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { makeCatalogue13 } from "../tests/fixtures";
import { PlannerStore } from "../planner/store";
import { newDocument, newProfile, newShortlistEntry } from "../planner/records";
import type { Profile } from "../planner/types";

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

const doc = newDocument({ title: "Synthetic degree certificate", type: "degree-certificate", availability: "available" });

const profile: Profile = {
  ...newProfile(),
  employment: [
    { id: "e1", organisation: "Synthetic Org A", role: "Analyst", start: "2022-01", end: "2022-12", current: false, mode: "full-time", weeklyHours: null, location: null, evidence: "not-recorded", notes: null, certifiedHours: { amount: "1000", unit: "hours", period: null, documentId: null } },
    { id: "e2", organisation: "Synthetic Org B", role: "Tutor", start: "2022-10", end: "2023-03", current: false, mode: "part-time", weeklyHours: null, location: null, evidence: "not-recorded", notes: null, certifiedHours: { amount: "200", unit: "hours", period: null, documentId: null } },
  ],
};

async function seed() {
  const s = new PlannerStore();
  await s.init();
  await s.apply([
    { type: "put", store: "documents", record: doc },
    { type: "put", store: "shortlist", record: newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha Data Science" }) },
    { type: "put", store: "profile", record: profile },
  ]);
  s.close();
}

const go = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};

describe("profile readiness workspace", () => {
  it("flags overlapping roles and does not add their certified hours", async () => {
    await seed();
    go("#/settings/profile");
    expect(await screen.findByText(/Overlapping roles \(counted once in time, never added twice\)/)).toBeInTheDocument();
    expect(screen.getByText(/Analyst, Synthetic Org A and Tutor, Synthetic Org B \(3 months\)/)).toBeInTheDocument();
    expect(screen.getByText(/hours not added: Some certified roles overlap in time/)).toBeInTheDocument();
    expect(screen.queryByText(/1200 hours/)).not.toBeInTheDocument();
  });

  it("requires a linked document for 'satisfied with evidence' and saves a general readiness item", async () => {
    await seed();
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/settings/profile");
    const panel = (await screen.findByRole("heading", { level: 2, name: "General readiness" })).closest("section")!;
    expect(within(panel).getByText(/No readiness items recorded/)).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Add readiness item" }));
    await user.type(within(panel).getByLabelText(/^Requirement/), "Degree recognition statement");
    await user.selectOptions(within(panel).getByLabelText("Area"), "recognition");
    await user.selectOptions(within(panel).getByLabelText("State"), "satisfied-with-evidence");
    expect(within(panel).getByText(/needs at least one linked document/)).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Save item" })).toBeDisabled();
    await user.click(within(panel).getByRole("checkbox", { name: "Synthetic degree certificate" }));
    expect(within(panel).getByRole("button", { name: "Save item" })).toBeEnabled();
    await user.click(within(panel).getByRole("button", { name: "Save item" }));
    expect(await within(panel).findByText("Degree recognition statement")).toBeInTheDocument();
    expect(within(panel).getByText("Evidence: Synthetic degree certificate")).toBeInTheDocument();
    expect(within(panel).getAllByText(/Satisfied, with evidence/).length).toBeGreaterThan(0);
  });

  it("records a course in its own credit system and totals per system without conversion", async () => {
    await seed();
    const user = userEvent.setup({ advanceTimers: () => {} });
    go("#/settings/profile");
    const panel = (await screen.findByRole("heading", { level: 2, name: "Courses and credits" })).closest("section")!;
    await user.click(within(panel).getByRole("button", { name: "Add course" }));
    await user.type(within(panel).getByLabelText(/Course title as printed/), "Synthetic Probability");
    await user.type(within(panel).getByLabelText(/Credits \(amount\)/), "3");
    expect(within(panel).getByRole("button", { name: "Save course" })).toBeDisabled();
    await user.type(within(panel).getByLabelText("Credit system"), "Egyptian credit hours");
    await user.selectOptions(within(panel).getByLabelText("Programme or scheme"), "PRG-A");
    await user.type(within(panel).getByLabelText("Requirement"), "Mathematics credits");
    await user.click(within(panel).getByRole("button", { name: "Add mapping" }));
    await user.click(within(panel).getByRole("button", { name: "Save course" }));
    expect(await within(panel).findByText(/Recorded credits: 3 Egyptian credit hours \(1 course\)/)).toBeInTheDocument();
    expect(within(panel).getByText(/Alpha Data Science: Mathematics credits · Your mapping \(not confirmed\)/)).toBeInTheDocument();
    expect(within(panel).queryByText(/ECTS\b(?! or any)/)).not.toBeInTheDocument();
  });
});
