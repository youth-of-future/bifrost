import { describe, expect, it } from "vitest";
import { makeCatalogue13 } from "../tests/fixtures";
import { emptyPlannerData } from "./types";
import type { EmploymentPeriod } from "./types";
import { newApplication, newEnglishEvidence, newProfile, newReferee, newRefereeRequest, newRequirement, newShortlistEntry, newTask } from "./records";
import {
  applicationEvents,
  applicationReadiness,
  buildPersonalIcs,
  eligibilitySuggestions,
  employmentSummary,
  englishSuggestion,
  myCatalogueEventIds,
  percent,
  personalItems,
  suggestedRequirements,
} from "./logic";
import { backupDue } from "./reminders";
import { buildIcs, buildContextIndex, eventHasId } from "../data/deadlines";
import { makeEvent } from "../tests/fixtures";

const ds = makeCatalogue13();
const A = ds.programmes.find((p) => p.id === "PRG-A")!;

const job = (p: Partial<EmploymentPeriod>): EmploymentPeriod => ({ id: Math.random().toString(36), organisation: "Org", role: "Engineer", start: null, end: null, current: false, mode: "full-time", weeklyHours: null, location: null, evidence: "cv", notes: null, ...p });

describe("readiness", () => {
  it("counts unknown items as not ready, leaves not-applicable out, and names the denominator", () => {
    const app = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" });
    app.requirements = [
      newRequirement({ category: "document", label: "CV", status: "ready" }),
      newRequirement({ category: "document", label: "Transcript", status: "unknown" }),
      newRequirement({ category: "document", label: "Portfolio", status: "not-applicable" }),
      newRequirement({ category: "english", label: "IELTS", status: "in-progress" }),
    ];
    const data = emptyPlannerData();
    const ref = newReferee({ name: "Synthetic Referee" });
    data.referees = [ref];
    data.refereeRequests = [newRefereeRequest({ refereeId: ref.id, applicationId: app.id, status: "submission-owner-confirmed" })];
    data.tasks = [newTask({ title: "Draft statement", applicationId: app.id }), newTask({ title: "Dropped", applicationId: app.id, status: "dropped" })];
    const r = applicationReadiness(app, data);
    expect(r.byCategory.document).toEqual({ done: 1, total: 2, unknown: 1 });
    expect(r.referees).toEqual({ done: 1, total: 1, unknown: 0 });
    expect(r.tasks).toEqual({ done: 0, total: 1, unknown: 0 });
    expect(r.overall).toEqual({ done: 2, total: 5, unknown: 1 });
    expect(percent(r.overall)).toBe(40);
    expect(r.explanation).toMatch(/2 of 5 preparation items/);
    expect(r.limits).toMatch(/not an admission probability/);
    expect(r.limits).toMatch(/100% does not mean every official requirement is met/);
    expect(r.limits).toMatch(/unknown items are never treated as satisfied/);
    expect(applicationReadiness(newApplication({ opportunityId: "X", kind: "programme", labelSnapshot: "X" }), data).explanation).toMatch(/cannot be calculated/);
  });

  it("does not count a referee requirement and the referee requests that fulfil it twice", () => {
    const app = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" });
    app.requirements = [
      newRequirement({ category: "referee", label: "2 references (stated mandatory total)", status: "in-progress" }),
      newRequirement({ category: "document", label: "CV", status: "ready" }),
    ];
    const data = emptyPlannerData();
    const a = newReferee({ name: "Synthetic Referee A" });
    const b = newReferee({ name: "Synthetic Referee B" });
    data.referees = [a, b];
    data.refereeRequests = [
      newRefereeRequest({ refereeId: a.id, applicationId: app.id, status: "letter-received" }),
      newRefereeRequest({ refereeId: b.id, applicationId: app.id, status: "request-sent" }),
    ];
    const r = applicationReadiness(app, data);
    expect(r.refereeRequirementsCovered).toBe(true);
    // CV + 2 requests = 3 items, not 4: the referee requirement is represented by its requests
    expect(r.overall).toEqual({ done: 2, total: 3, unknown: 0 });
    expect(r.byCategory.referee).toEqual({ done: 0, total: 1, unknown: 0 }); // still shown on its own line
    expect(r.explanation).toMatch(/not counted twice/);
    // without requests, the requirement itself counts
    data.refereeRequests = [];
    expect(applicationReadiness(app, data).overall).toEqual({ done: 1, total: 2, unknown: 0 });
  });
});

describe("employment summary", () => {
  it("counts overlapping months once, reports concurrency, excludes internships and never infers hours", () => {
    const s = employmentSummary(
      [
        job({ organisation: "Intern Co", start: "2023-01", end: "2023-03", mode: "internship" }),
        job({ organisation: "First", start: "2023-04", end: "2023-12" }),
        job({ organisation: "Second", start: "2023-10", end: "2024-03", mode: "part-time" }),
        job({ organisation: "Second", start: "2024-04", end: "2024-06", weeklyHours: 40 }),
      ],
      "2026-12-25",
    );
    expect(s.distinctMonths).toBe(15); // Apr 2023 - Jun 2024
    expect(s.concurrentMonths).toBe(3); // Oct-Dec 2023
    expect(s.periods).toBe(3);
    expect(s.periodsWithoutHours).toBe(2);
  });
});

describe("eligibility suggestions", () => {
  it("never satisfies English from the wrong IELTS variant or treats an English-medium degree as an exemption", () => {
    const general = newEnglishEvidence({ kind: "test-completed", title: "t", testType: "IELTS General Training", scores: { overall: "8.0", listening: null, reading: null, writing: "8.0", speaking: null } });
    expect(englishSuggestion(A, [general]).status).toBe("evidence-missing");
    const academic = newEnglishEvidence({ kind: "test-completed", title: "t", testType: "IELTS Academic", scores: { overall: "7.0", listening: null, reading: null, writing: "6.0", speaking: null } });
    expect(englishSuggestion(A, [academic]).status).toBe("appears-satisfied");
    const lowWriting = newEnglishEvidence({ kind: "test-completed", title: "t", testType: "IELTS Academic", scores: { overall: "7.0", listening: null, reading: null, writing: "5.5", speaking: null } });
    expect(englishSuggestion(A, [lowWriting]).status).toBe("potential-mismatch");
    const moi = newEnglishEvidence({ kind: "moi-certificate", title: "MOI" });
    const s = englishSuggestion(A, [moi]);
    expect(s.status).toBe("potentially-satisfied");
    expect(s.reason).toMatch(/not an automatic exemption/);
    expect(englishSuggestion(ds.programmes.find((p) => p.id === "PRG-B")!, []).status).toBe("unclear");
  });
  it("keeps academic fit unclear and flags work, leadership and return conditions for review only", () => {
    const data = emptyPlannerData();
    data.profile = [{ ...newProfile(), employment: [job({ start: "2023-01", end: "2024-12" })] }];
    const out = eligibilitySuggestions(A, ds.scholarships!.slice(0, 1), data, "2026-12-25");
    expect(out.find((x) => x.area === "academic")!.status).toBe("unclear");
    const work = out.find((x) => x.area === "work-experience")!;
    expect(work.status).toBe("evidence-missing"); // hours not stated, never estimated
    expect(work.reason).toMatch(/24 distinct months/);
    expect(out.find((x) => x.area === "leadership")!.status).toBe("evidence-missing");
    expect(out.find((x) => x.area === "return-obligation")!.status).toBe("unclear");
    expect(out.every((x) => x.status !== "explicit-mismatch")).toBe(true);
  });
});

describe("suggested requirements", () => {
  it("suggests from this programme's recorded requirements only and skips items already present", () => {
    const app = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" });
    const first = suggestedRequirements(A, ds.scholarships!.slice(0, 1), app).map((r) => r.label);
    expect(first).toEqual(expect.arrayContaining(["CV (required)", "Transcript (required)", "English language evidence", "2 references (stated mandatory total)", "Funding application: Alpha Excellence Award"]));
    app.requirements = [newRequirement({ category: "document", label: "CV (required)" })];
    expect(suggestedRequirements(A, [], app).map((r) => r.label)).not.toContain("CV (required)");
  });
});

describe("personal calendar privacy", () => {
  it("exports personal items as private all-day events without notes or references, and keeps them out of the public export", () => {
    const data = emptyPlannerData();
    const app = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha", portalReference: "REF-SECRET-123", notes: "private note" });
    data.applications = [app];
    data.tasks = [newTask({ title: "Book test", dueDate: "2027-01-10", kind: "target", notes: "secret task note", applicationId: app.id })];
    data.englishEvidence = [newEnglishEvidence({ kind: "test-booked", title: "IELTS", testType: "IELTS Academic", testDate: "2027-01-20" })];
    const items = personalItems(data);
    expect(items.map((i) => i.title)).toEqual(["Book test", "IELTS Academic (booking not confirmed)"]);
    const ics = buildPersonalIcs(items, "2026-12-25T10:00:00.000Z");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270110");
    expect(ics).toContain("[Personal] Personal target: Book test");
    expect(ics).not.toMatch(/REF-SECRET|secret task note|private note/);
    expect(ics).not.toMatch(/DTSTART:\d{8}T/); // never a timed event
    const pub = buildIcs(ds.deadlines!, { snapshotDate: ds.snapshotDate, context: buildContextIndex(ds) });
    expect(pub).not.toMatch(/Book test|IELTS Academic \(booking|personal\.application-planner/);
  });
  it("links catalogue events to the user's own opportunities and selected routes", () => {
    const data = emptyPlannerData();
    data.shortlist = [newShortlistEntry({ opportunityId: "PRG-B", kind: "programme", labelSnapshot: "Beta" })];
    data.applications = [newApplication({ opportunityId: "PRG-X", kind: "programme", labelSnapshot: "X", fundingRoutes: [{ id: "SCH-1", label: "Alpha Excellence", decision: "applied", notes: null }] })];
    const ids = myCatalogueEventIds(ds, data);
    expect(ids.has("DL-b1")).toBe(true);
    expect(ids.has("DL-s1")).toBe(true); // via the selected route SCH-1
    expect(ids.has("DL-c1")).toBe(false);
  });
});

describe("backup reminder", () => {
  const meta = { lastBackupAt: null as string | null, lastChangeAt: null as string | null, lastImport: null, backupReminderDays: 14, persistRequested: null };
  it("reminds only when there is data that is not backed up and the interval has passed", () => {
    const now = new Date("2027-01-20T00:00:00Z");
    expect(backupDue(meta, 0, now)).toBe(false);
    expect(backupDue(meta, 3, now)).toBe(true);
    expect(backupDue({ ...meta, lastBackupAt: "2027-01-01T00:00:00Z", lastChangeAt: "2026-12-31T00:00:00Z" }, 3, now)).toBe(false);
    expect(backupDue({ ...meta, lastBackupAt: "2027-01-01T00:00:00Z", lastChangeAt: "2027-01-02T00:00:00Z" }, 3, now)).toBe(true);
    expect(backupDue({ ...meta, lastBackupAt: "2027-01-15T00:00:00Z", lastChangeAt: "2027-01-16T00:00:00Z" }, 3, now)).toBe(false);
    expect(backupDue({ ...meta, backupReminderDays: 0 }, 3, now)).toBe(false);
  });
});

describe("existing records after a reconciled duplicate (AP-07/08, schema 1.4 aliasIds)", () => {
  // A record saved before 1.4 points at the absorbed id; the merged event carries it in aliasIds.
  const merged = makeEvent({ id: "DL-kept", opportunityIds: ["PRG-OTHER"], aliasIds: ["DL-absorbed"] });
  const data = { ...ds, deadlines: [...(ds.deadlines ?? []), merged] };
  it("resolves the absorbed id to the merged event", () => {
    expect(eventHasId(merged, "DL-absorbed")).toBe(true);
    expect(eventHasId(merged, "DL-kept")).toBe(true);
    expect(eventHasId(merged, "DL-unrelated")).toBe(false);
  });
  it("keeps an application's explicitly linked deadline after migration", () => {
    const app = { opportunityId: "PRG-NONE", fundingRoutes: [], deadlineIds: ["DL-absorbed"] };
    expect(applicationEvents(data, app).map((e) => e.id)).toContain("DL-kept");
    const planner = { ...emptyPlannerData(), applications: [{ ...newApplication({ opportunityId: "PRG-NONE", kind: "programme", labelSnapshot: "Old record" }), deadlineIds: ["DL-absorbed"] }] };
    expect(myCatalogueEventIds(data, planner).has("DL-kept")).toBe(true);
  });
});
