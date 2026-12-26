// AP-04 personal planner: storage, transactions, backup validation, restore, merge and money handling.
// All data here is synthetic.
import { describe, expect, it } from "vitest";
import { openDB } from "idb";
import { PlannerStore, DB_NAME, DB_VERSION } from "./store";
import {
  buildBackup,
  canonicalJson,
  mergeOps,
  mergeSummary,
  parseBackup,
  planMerge,
  replaceOps,
  sha256Hex,
  storeToCsv,
} from "./backup";
import { newApplication, newDocument, newExpense, newProfile, newReferee, newRefereeRequest, newShortlistEntry, newTask } from "./records";
import { addDecimals, formatMoney, multiplyDecimal, parseDecimalInput, totalsByCurrency } from "./money";
import { validateRecord } from "./validate";
import { emptyPlannerData, recordCount, STORE_NAMES } from "./types";
import type { PlannerData } from "./types";

async function readyStore(name = DB_NAME) {
  const s = new PlannerStore(name);
  await s.init();
  expect(s.getSnapshot().status).toBe("ready");
  return s;
}

function sampleData(): PlannerData {
  const d = emptyPlannerData();
  const profile = { ...newProfile(), displayName: "Test Applicant", nationality: "Testland" };
  const sl = newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "MSc Alpha", priority: 1 });
  const app = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "MSc Alpha", intake: "2027/28", shortlistId: sl.id });
  const ref = newReferee({ name: "Dr Example", category: "academic" });
  const req = newRefereeRequest({ refereeId: ref.id, applicationId: app.id, status: "agreed" });
  d.profile.push(profile);
  d.shortlist.push(sl);
  d.applications.push(app);
  d.referees.push(ref);
  d.refereeRequests.push(req);
  d.tasks.push(newTask({ title: "Draft statement", applicationId: app.id, dueDate: "2027-01-10" }));
  d.documents.push(newDocument({ title: "Transcript", type: "transcript", availability: "available" }));
  d.expenses.push(newExpense({ label: "Application fee", money: { amount: "50.00", currency: "EUR" }, status: "paid", basis: "actual", applicationId: app.id }));
  return d;
}

describe("planner storage (IndexedDB)", () => {
  it("creates every store at the current schema version and starts empty", async () => {
    const s = await readyStore();
    expect(recordCount(s.getSnapshot().data)).toBe(0);
    s.close();
    const db = await openDB(DB_NAME, DB_VERSION);
    expect([...db.objectStoreNames].sort()).toEqual([...STORE_NAMES, "meta"].sort());
    db.close();
  });

  it("persists records across a reopen (reload)", async () => {
    const s = await readyStore();
    await s.put("profile", { ...newProfile(), displayName: "Persisted" });
    s.close();
    const again = await readyStore();
    expect(again.getSnapshot().data.profile[0].displayName).toBe("Persisted");
    expect(again.getSnapshot().meta.lastChangeAt).not.toBeNull();
  });

  it("separate databases (browser profiles) do not share records", async () => {
    const a = await readyStore("profile-a");
    const b = await readyStore("profile-b");
    await a.put("tasks", newTask({ title: "Only in A" }));
    expect(b.getSnapshot().data.tasks).toHaveLength(0);
  });

  it("applies a multi-record change all-or-nothing", async () => {
    const s = await readyStore();
    const keep = newTask({ title: "Existing" });
    await s.put("tasks", keep);
    const bad = { ...newTask({ title: "Broken" }), id: undefined } as unknown as { id: string };
    await expect(
      s.apply([
        { type: "put", store: "tasks", record: newTask({ title: "New 1" }) },
        { type: "clear", store: "documents" },
        { type: "put", store: "tasks", record: bad },
      ]),
    ).rejects.toBeTruthy();
    const titles = s.getSnapshot().data.tasks.map((t) => t.title);
    expect(titles).toEqual(["Existing"]);
  });

  it("reports unavailable storage without throwing", async () => {
    const original = globalThis.indexedDB;
    // simulate a browser mode without IndexedDB
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
    const s = new PlannerStore("x");
    await s.init();
    expect(s.getSnapshot().status).toBe("unavailable");
    expect(s.getSnapshot().error).toMatch(/IndexedDB/);
    globalThis.indexedDB = original;
  });

  it("reset clears every personal store", async () => {
    const s = await readyStore();
    await s.apply(replaceOps(sampleData()));
    expect(recordCount(s.getSnapshot().data)).toBeGreaterThan(5);
    await s.resetAll();
    expect(recordCount(s.getSnapshot().data)).toBe(0);
  });
});

describe("record validation", () => {
  it("accepts factory records and rejects malformed ones", () => {
    expect(validateRecord("tasks", newTask({ title: "Fine" }))).toEqual([]);
    expect(validateRecord("expenses", newExpense({ label: "Fee", money: { amount: "12,5", currency: "EUR" } }))[0]).toMatch(/decimal/);
    expect(validateRecord("applications", { ...newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "A" }), stage: "won" }).join(" ")).toMatch(
      /stage must be one of/,
    );
    expect(validateRecord("profile", { ...newProfile(), qualifications: [{ id: "q", title: "BEng" }] }).length).toBeGreaterThan(0);
  });

  it("keeps unknown weekly hours as null (never inferred) and accepts month-level dates", () => {
    const p = newProfile();
    p.employment.push({
      id: "e1",
      organisation: "Org",
      role: "Engineer",
      start: "2025-03",
      end: "2025-05",
      current: false,
      mode: "part-time",
      weeklyHours: null,
      location: null,
      evidence: "owner-confirmed",
      notes: null,
    });
    expect(validateRecord("profile", p)).toEqual([]);
  });
});

describe("backups", () => {
  it("round-trips: export, validate, restore into an empty workspace with identical content", async () => {
    const data = sampleData();
    const file = await buildBackup(data, { catalogueSnapshot: "2026-12-24" });
    expect(file.counts.applications).toBe(1);
    const parsed = await parseBackup(JSON.stringify(file), { catalogueIds: new Set(["PRG-A"]) });
    expect(parsed.errors).toEqual([]);
    expect(parsed.ok).toBe(true);
    const s = await readyStore("restore-target");
    await s.apply(replaceOps(parsed.data!));
    const restored = s.getSnapshot().data;
    for (const store of STORE_NAMES) {
      expect(canonicalJson([...restored[store]].sort((a, b) => a.id.localeCompare(b.id)))).toBe(canonicalJson(file.stores[store]));
    }
  });

  it("rejects a corrupted or edited file before anything is written", async () => {
    const file = await buildBackup(sampleData(), { catalogueSnapshot: null });
    const tampered = JSON.parse(JSON.stringify(file));
    tampered.stores.tasks[0].title = "Changed after export";
    const r = await parseBackup(JSON.stringify(tampered));
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/integrity check failed/);
    expect((await parseBackup("{not json")).errors[0]).toMatch(/not valid JSON/);
    expect((await parseBackup(JSON.stringify({ format: "something-else" }))).ok).toBe(false);
  });

  it("rejects newer schema versions and invalid records even with a matching checksum", async () => {
    const file = await buildBackup(sampleData(), { catalogueSnapshot: null });
    expect((await parseBackup(JSON.stringify({ ...file, schemaVersion: 99 }))).errors[0]).toMatch(/newer version/);
    const stores = JSON.parse(JSON.stringify(file.stores));
    stores.expenses[0].money.amount = "fifty";
    const resigned = { ...file, stores, sha256: await sha256Hex(canonicalJson(stores)) };
    const r = await parseBackup(JSON.stringify(resigned));
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toMatch(/amount must be a decimal/);
  });

  it("a failed import leaves existing records untouched", async () => {
    const s = await readyStore();
    await s.put("tasks", newTask({ title: "Mine" }));
    const file = await buildBackup(sampleData(), { catalogueSnapshot: null });
    const bad = JSON.parse(JSON.stringify(file));
    bad.stores.tasks.push({ id: "broken" });
    bad.sha256 = await sha256Hex(canonicalJson(bad.stores));
    const r = await parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    expect(s.getSnapshot().data.tasks.map((t) => t.title)).toEqual(["Mine"]);
  });

  it("flags catalogue ids that no longer exist but keeps the records", async () => {
    const file = await buildBackup(sampleData(), { catalogueSnapshot: null });
    const r = await parseBackup(JSON.stringify(file), { catalogueIds: new Set(["PRG-Z"]) });
    expect(r.ok).toBe(true);
    expect(r.missingCatalogueIds).toEqual(["PRG-A"]);
    expect(r.data!.shortlist).toHaveLength(1);
  });

  it("preserves unknown fields under `extra`", async () => {
    const data = sampleData();
    (data.tasks[0] as unknown as Record<string, unknown>).futureField = "kept";
    const file = await buildBackup(data, { catalogueSnapshot: null });
    const r = await parseBackup(JSON.stringify(file));
    expect(r.data!.tasks[0].extra).toEqual({ futureField: "kept" });
  });
});

describe("merge", () => {
  it("skips identical records, lists conflicts and suspected duplicates, never silently newest-wins", async () => {
    const mine = sampleData();
    const incoming: PlannerData = JSON.parse(JSON.stringify(mine));
    incoming.tasks[0].title = "Draft statement (edited elsewhere)"; // same id, different content -> conflict
    const dupApp = newApplication({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "MSc Alpha", intake: "2027/28" });
    incoming.applications.push(dupApp); // same natural key, new id -> suspected duplicate
    incoming.tasks.push(newTask({ title: "Linked to duplicate", applicationId: dupApp.id }));
    const plan = planMerge(mine, incoming);
    const sum = mergeSummary(plan);
    expect(sum.conflicts).toBe(1);
    expect(sum.duplicates).toBe(1);
    expect(sum.added).toBe(1);
    expect(sum.identical).toBe(recordCount(mine) - 1);

    const keepMine = mergeOps(plan, { conflicts: "keep-mine", duplicates: "skip" });
    expect(keepMine).toHaveLength(1);
    const linked = keepMine[0] as unknown as { record: { applicationId: string } };
    expect(linked.record.applicationId).toBe(mine.applications[0].id); // re-pointed to the existing application

    const takeTheirs = mergeOps(plan, { conflicts: "take-imported", duplicates: "import-both" });
    expect(takeTheirs).toHaveLength(3);
  });

  it("merge into the database is transactional and does not duplicate on re-import", async () => {
    const s = await readyStore();
    const data = sampleData();
    await s.apply(replaceOps(data));
    const before = recordCount(s.getSnapshot().data);
    const plan = planMerge(s.getSnapshot().data, data);
    await s.apply(mergeOps(plan, { conflicts: "keep-mine", duplicates: "skip" }));
    expect(recordCount(s.getSnapshot().data)).toBe(before);
  });
});

describe("money", () => {
  it("adds decimals exactly and keeps currencies apart", () => {
    expect(addDecimals(["0.1", "0.2"])).toBe("0.30");
    expect(totalsByCurrency([
      { amount: "85", currency: "GBP" },
      { amount: "100.50", currency: "EUR" },
      { amount: "0.50", currency: "EUR" },
    ])).toEqual([
      { currency: "EUR", amount: "101.00", count: 2 },
      { currency: "GBP", amount: "85.00", count: 1 },
    ]);
    expect(multiplyDecimal("85.00", "1.193925")).toBe("101.48");
    expect(formatMoney({ amount: "1234567.5", currency: "SEK" })).toBe("SEK 1,234,567.50");
    expect(parseDecimalInput("1,200.5")).toBe("1200.5");
    expect(parseDecimalInput("12abc")).toBeNull();
  });
});

describe("CSV export", () => {
  it("splits money into amount and currency and neutralises formulas", () => {
    const csv = storeToCsv([newExpense({ label: "=HYPERLINK(1)", money: { amount: "85.00", currency: "GBP" } })]);
    expect(csv.startsWith("\ufeff")).toBe(true);
    const [header, row] = csv.slice(1).trim().split("\r\n");
    expect(header.split(",")).toEqual(expect.arrayContaining(["amount", "currency", "label"]));
    expect(row).toContain("'=HYPERLINK(1)");
    expect(row).toContain("85.00");
  });
});
