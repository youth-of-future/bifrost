// AP-07.1 release corrections, with a synthetic catalogue only (no real applicant data).
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import App from "../App";
import { makeCatalogue13, makeEvent } from "../tests/fixtures";
import { eventKindLabel } from "../data/deadlines";
import type { ExplorerDataset } from "../types/explorer";

const REG = makeEvent({
  id: "DL-reg",
  kind: "application",
  obligation: "entrance-exam-registration",
  localDate: "2026-12-31",
  localTime: "23:59",
  timeZone: "CEST (as stated; likely page error for CET)",
  dateOnly: false,
  roundFunding: "admission-only",
  opportunityIds: ["PRG-A"],
  claimIds: ["CLM-REG"],
});
const ADM = makeEvent({ id: "DL-adm", kind: "application", obligation: "programme-admission", localDate: "2027-05-15", roundFunding: "admission-only", opportunityIds: ["PRG-A"], claimIds: ["CLM-ADM"] });

function catalogue(): ExplorerDataset {
  const ds = makeCatalogue13();
  ds.schemaVersion = "1.4";
  ds.deadlines = [REG, ADM];
  const a = ds.programmes.find((p) => p.id === "PRG-A")!;
  a.applicationFee = 0;
  a.applicationFeeCurrency = null;
  a.applicationFeeClaimId = "CLM-FEE0";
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

describe("entrance-exam registration stays distinct from the programme application (TU Dortmund pattern)", () => {
  it("labels the registration as entrance-exam registration in the agenda, never as a programme application", async () => {
    go("#/calendar?view=agenda");
    const regTitle = await screen.findAllByText(/31 Dec|Dec 31/);
    expect(regTitle.length).toBeGreaterThan(0);
    const rows = document.querySelectorAll(".ap-deadline");
    const reg = [...rows].find((r) => r.textContent?.includes("23:59"))!;
    const adm = [...rows].find((r) => !r.textContent?.includes("23:59"))!;
    expect(reg.querySelector(".ap-deadline__meta")!.textContent).toMatch(/^Entrance-exam registration/);
    expect(reg.textContent).not.toMatch(/Programme application/);
    // the published zone and its qualification are kept as stated
    expect(reg.textContent).toMatch(/CEST \(as stated; likely page error for CET\)/);
    expect(adm.querySelector(".ap-deadline__meta")!.textContent).toMatch(/^Programme application/);
    expect(eventKindLabel(REG)).toBe("Entrance-exam registration deadline");
  });

  it("shows both dates, separately labelled, on the programme profile", async () => {
    go("#/programmes/PRG-A?tab=application");
    await screen.findByRole("heading", { level: 1 });
    const rows = await screen.findAllByText(/Entrance-exam registration|Programme application/, { selector: ".ap-deadline__meta span" });
    expect(rows.map((r) => r.textContent)).toEqual(expect.arrayContaining(["Entrance-exam registration", "Programme application"]));
  });
});

describe("country figures have explicit labels and denominators", () => {
  it("states what each Countries figure counts", async () => {
    go("#/countries");
    await screen.findByRole("heading", { level: 1, name: "Countries" });
    const figures = screen.getByLabelText("What the country figures count");
    for (const label of ["Countries shown", "Study destinations", "Country records", "Multi-country programmes"]) expect(within(figures).getByText(label)).toBeInTheDocument();
    expect(within(figures).getByText(/with verified facts; the rest await research/)).toBeInTheDocument();
  });

  it("labels the Overview figure as study destinations with the shared multi-country count", async () => {
    go("#/");
    expect(await screen.findByText("Study destinations")).toBeInTheDocument();
    expect(screen.getByText(/countries with a programme location; \d+ programmes span several/)).toBeInTheDocument();
    expect(screen.queryByText("Destination countries")).toBeNull();
  });

  it("names the country in the breadcrumb and title of a country profile", async () => {
    go("#/countries/Germany");
    const crumbs = await screen.findByRole("navigation", { name: /breadcrumb/i });
    expect(within(crumbs).getByText("Germany")).toBeInTheDocument();
    expect(within(crumbs).queryByText("Not found")).toBeNull();
  });
});

describe("explicit zero application fee", () => {
  it("shows a stated zero as 'No application fee' with its claim, never as 'Not captured'", async () => {
    go("#/programmes/PRG-A?tab=fees");
    expect(await screen.findByText(/No application fee/)).toBeInTheDocument();
    expect(screen.getByText(/stated by the source, CLM-FEE0/)).toBeInTheDocument();
  });
});
