import { describe, expect, it } from "vitest";
import type { DeadlineEvent, ExplorerDataset } from "../types/explorer";
import { asDisplayDeadline, buildDeadlineIndex, sortByName, sortBySoonest } from "./deadlineSort";

const ev = (id: string, localDate: string, opportunityIds: string[], kind: string, extra: Partial<DeadlineEvent> = {}): DeadlineEvent => ({
  id,
  kind,
  localDate,
  localTime: null,
  timeZone: null,
  cairo: null,
  cairoNote: null,
  dateOnly: true,
  class: "confirmed",
  roundFunding: null,
  intake: null,
  description: "",
  sourceUrl: null,
  sourceUrls: [],
  evidence: [],
  opportunityIds,
  claimIds: [],
  ...extra,
});

const prog = (id: string, name: string) => ({ id, name }) as unknown as ExplorerDataset["programmes"][number];

function dataset(): ExplorerDataset {
  return {
    schemaVersion: "1.3",
    snapshotDate: "2026-12-24",
    programmes: [prog("P1", "Beta"), prog("P2", "Alpha"), prog("P3", "Gamma"), prog("P4", "Delta"), prog("P5", "Aardvark")],
    scholarships: [
      { id: "S1", name: "Scheme One" },
      { id: "S2", name: "Scheme Two" },
    ] as unknown as ExplorerDataset["scholarships"],
    fundingLinks: [{ id: "L1", scholarshipId: "S1", programmeId: "P3" }] as unknown as ExplorerDataset["fundingLinks"],
    deadlines: [
      ev("E-past", "2026-12-01", ["P1"], "application", { obligation: "programme-admission" }), // past: never upcoming
      ev("E1", "2027-03-01", ["P1"], "application", { obligation: "programme-admission", roundFunding: "self-funded" }),
      ev("E2", "2027-01-15", ["P2"], "application", { obligation: "programme-admission", roundFunding: "admission-only" }),
      ev("E3", "2027-01-10", ["P2"], "documents", { obligation: "supporting-documents" }), // documents: not an application date
      ev("E4", "2027-02-01", ["P4"], "scholarship", { obligation: "scholarship-application", roundFunding: "full-scholarship" }),
      ev("E5", "2027-01-05", ["S1"], "scholarship", { obligation: "scholarship-application" }),
      ev("E6", "2027-01-02", ["S2"], "nomination", { obligation: "nomination" }), // nomination: separate obligation
      ev("E7", "2027-01-15", ["P5"], "application", { obligation: "programme-admission", localTime: "12:00" }),
    ],
  };
}

describe("deadline ordering", () => {
  const idx = buildDeadlineIndex(dataset(), "2026-12-25");

  it("never treats a past date as upcoming and ignores non-application obligations for the application order", () => {
    expect(idx.programmeApplication.get("P1")?.event.id).toBe("E1");
    expect(idx.programmeApplication.get("P2")?.event.id).toBe("E2");
    expect(idx.programmeApplication.has("P3")).toBe(false);
  });

  it("labels admission rounds separately (self-funded versus general admission)", () => {
    expect(idx.programmeApplication.get("P1")?.label).toBe("Programme admission · Self-funded round");
    expect(idx.programmeApplication.get("P2")?.label).toBe("Programme admission · General admission");
  });

  it("counts a programme-level funding round as an application date, and as a funding date", () => {
    expect(idx.programmeApplication.get("P4")?.event.id).toBe("E4");
    expect(idx.programmeFunding.get("P4")?.event.id).toBe("E4");
  });

  it("takes a linked scheme's scholarship deadline as the programme's funding date, labelled as the scheme's", () => {
    const f = idx.programmeFunding.get("P3");
    expect(f?.event.id).toBe("E5");
    expect(f?.viaScheme).toBe(true);
    expect(f?.label).toBe("Linked scheme: Scheme One");
  });

  it("orders schemes by their own scholarship-application date only", () => {
    expect(idx.scholarshipApplication.get("S1")?.event.id).toBe("E5");
    expect(idx.scholarshipApplication.has("S2")).toBe(false);
  });

  it("sorts soonest first, entries without an upcoming date last, and breaks ties by time, name and id", () => {
    const d = dataset();
    const order = sortBySoonest(d.programmes, (p) => idx.programmeApplication.get(p.id)).map((p) => p.id);
    // P2 (15 Jan, no time) and P5 (15 Jan 12:00): the published time sorts before an untimed date on the same day.
    expect(order).toEqual(["P5", "P2", "P4", "P1", "P3"]);
  });

  it("name order is case-insensitive and deterministic", () => {
    expect(sortByName(dataset().programmes).map((p) => p.name)).toEqual(["Aardvark", "Alpha", "Beta", "Delta", "Gamma"]);
  });

  it("gives the card the event's own date and an unverified flag for unconfirmed events", () => {
    const d = asDisplayDeadline({ event: ev("X", "2027-01-01", [], "application", { class: "unconfirmed" }), label: "L", viaScheme: false });
    expect(d).toMatchObject({ date: "2027-01-01", purpose: "L", verified: false });
    expect(asDisplayDeadline(undefined)).toBeNull();
  });
});
