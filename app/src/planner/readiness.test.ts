// AP-09 private readiness workspace: schema 2 migration (IndexedDB and backups), validation and the pure helpers.
// All data here is synthetic. The real browser database is never opened: fake-indexeddb gives every test a fresh,
// in-memory IndexedDB (src/tests/setup.ts).
import { describe, expect, it } from "vitest";
import { openDB } from "idb";
import { PlannerStore, DB_VERSION, upgradeDb } from "./store";
import { buildBackup, canonicalJson, mergeOps, parseBackup, planMerge, sha256Hex } from "./backup";
import { newCourse, newDocument, newProfile, newReadinessItem, newTask } from "./records";
import { validateRecord } from "./validate";
import { STORE_NAMES, V1_STORE_NAMES, emptyPlannerData, PLANNER_SCHEMA_VERSION } from "./types";
import type { EmploymentPeriod } from "./types";
import { certifiedHoursSummary, creditTotals, employmentOverlaps, readinessSummary } from "./readiness";

const job = (id: string, start: string | null, end: string | null, extra: Partial<EmploymentPeriod> = {}): EmploymentPeriod => ({
  id,
  organisation: `Org ${id}`,
  role: "Synthetic role",
  start,
  end,
  current: false,
  mode: "full-time",
  weeklyHours: null,
  location: null,
  evidence: "not-recorded",
  notes: null,
  ...extra,
});

/** A schema-1 database exactly as AP-04..AP-08 created it, with synthetic records. */
async function makeV1Database(name: string) {
  const db = await openDB(name, 1, {
    upgrade(d) {
      for (const s of V1_STORE_NAMES) d.createObjectStore(s, { keyPath: "id" });
      d.createObjectStore("meta", { keyPath: "key" });
    },
  });
  const profile = { ...newProfile(), displayName: "Synthetic Applicant", employment: [job("e1", "2022-01", "2022-12")] };
  const task = newTask({ title: "Synthetic task" });
  await db.put("profile", profile);
  await db.put("tasks", task);
  await db.put("meta", { key: "lastBackupAt", value: "2026-12-01T10:00:00.000Z" });
  db.close();
  return { profile, task };
}

describe("schema 2 migration (IndexedDB)", () => {
  it("upgrades a v1 database without touching existing records and adds empty courses and readiness stores", async () => {
    const { profile, task } = await makeV1Database("migrate-v1");
    const s = new PlannerStore("migrate-v1");
    await s.init();
    const snap = s.getSnapshot();
    expect(snap.status).toBe("ready");
    expect(canonicalJson(snap.data.profile)).toBe(canonicalJson([profile]));
    expect(canonicalJson(snap.data.tasks)).toBe(canonicalJson([task]));
    expect(snap.data.courses).toEqual([]);
    expect(snap.data.readiness).toEqual([]);
    expect(snap.meta.lastBackupAt).toBe("2026-12-01T10:00:00.000Z");
    s.close();
    const db = await openDB("migrate-v1");
    expect(db.version).toBe(DB_VERSION);
    expect(DB_VERSION).toBe(2);
    expect([...db.objectStoreNames].sort()).toEqual([...STORE_NAMES, "meta"].sort());
    db.close();
  });

  it("a failed upgrade leaves the database at v1 with its records (the version change is one transaction)", async () => {
    const { task } = await makeV1Database("migrate-abort");
    await expect(
      openDB("migrate-abort", 2, {
        upgrade(db, oldVersion, _newVersion, tx) {
          upgradeDb(db, oldVersion);
          tx.done.catch(() => {}); // the abort below is the simulated failure
          tx.abort();
        },
      }),
    ).rejects.toThrow();
    const db = await openDB("migrate-abort");
    expect(db.version).toBe(1);
    expect(db.objectStoreNames.contains("courses")).toBe(false);
    expect(await db.get("tasks", task.id)).toEqual(task);
    db.close();
    // a later normal open completes the upgrade
    const s = new PlannerStore("migrate-abort");
    await s.init();
    expect(s.getSnapshot().data.tasks).toHaveLength(1);
    s.close();
  });

  it("a fresh install creates every store once", async () => {
    const s = new PlannerStore("fresh-v2");
    await s.init();
    s.close();
    const db = await openDB("fresh-v2");
    expect([...db.objectStoreNames].sort()).toEqual([...STORE_NAMES, "meta"].sort());
    db.close();
  });
});

describe("schema 2 backups", () => {
  it("imports a schema-1 backup: new stores start empty, employment keeps no certified figure, nothing moves to `extra`", async () => {
    const v1 = Object.fromEntries(V1_STORE_NAMES.map((s) => [s, [] as unknown[]]));
    const profile = { ...newProfile(), employment: [job("e1", "2021-03", "2022-02")] };
    v1.profile = [profile];
    const file = { format: "application-planner-backup", formatVersion: 1, schemaVersion: 1, exportedAt: "2026-12-01T10:00:00.000Z", app: { catalogueSnapshot: null }, counts: {}, stores: v1, sha256: await sha256Hex(canonicalJson(v1)) };
    const r = await parseBackup(JSON.stringify(file));
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.data!.courses).toEqual([]);
    expect(r.data!.readiness).toEqual([]);
    expect(r.data!.profile[0].employment[0].certifiedHours).toBeUndefined();
    expect(r.data!.profile[0].extra).toBeUndefined();
    expect(canonicalJson(r.data!.profile)).toBe(canonicalJson([profile]));
  });

  it("round-trips courses, readiness items and certified hours", async () => {
    const d = emptyPlannerData();
    const doc = newDocument({ title: "Synthetic employment certificate", type: "other", availability: "available" });
    d.documents.push(doc);
    d.profile.push({ ...newProfile(), employment: [job("e1", "2022-01", "2022-12", { certifiedHours: { amount: "1450", unit: "hours", period: "2022", documentId: doc.id } })] });
    d.courses.push(newCourse({ title: "Synthetic Linear Algebra", code: "MTH 101", credits: { amount: "3", system: "Egyptian credit hours" }, gradeAsStated: "A-" }));
    d.readiness.push(newReadinessItem({ area: "certified-hours", requirementKey: "work:hours", requirementText: "Synthetic hours condition", state: "satisfied-with-evidence", evidenceDocumentIds: [doc.id] }));
    const file = await buildBackup(d, { catalogueSnapshot: null });
    expect(file.schemaVersion).toBe(PLANNER_SCHEMA_VERSION);
    const r = await parseBackup(JSON.stringify(file));
    expect(r.errors).toEqual([]);
    for (const s of STORE_NAMES) expect(canonicalJson(r.data![s])).toBe(canonicalJson(file.stores[s]));
  });
});

describe("readiness validation", () => {
  it("never accepts 'satisfied with evidence' without a linked document, and starts new items as unknown", () => {
    const item = newReadinessItem({ area: "english", requirementKey: "english:tests", requirementText: "Synthetic English requirement" });
    expect(item.state).toBe("unknown");
    expect(validateRecord("readiness", item)).toEqual([]);
    expect(validateRecord("readiness", { ...item, state: "satisfied-with-evidence" }).join(" ")).toMatch(/needs at least one linked evidence document/);
    expect(validateRecord("readiness", { ...item, state: "satisfied-with-evidence", evidenceDocumentIds: ["doc-1"] })).toEqual([]);
    expect(validateRecord("readiness", { ...item, state: "probably-fine" }).join(" ")).toMatch(/must be one of/);
  });

  it("keeps course credits in their own system and rejects negative certified figures", () => {
    const course = newCourse({ title: "Synthetic Statistics", credits: { amount: "3", system: "Egyptian credit hours" } });
    expect(validateRecord("courses", course)).toEqual([]);
    expect(validateRecord("courses", { ...course, credits: { amount: "3", system: "" } }).join(" ")).toMatch(/system must not be empty/);
    expect(validateRecord("courses", { ...course, mappings: [{ opportunityId: "PRG-A", requirementKey: "academic:math", requirementText: "Maths", status: "auto", basis: null }] }).join(" ")).toMatch(/must be one of/);
    const p = { ...newProfile(), employment: [job("e1", "2022-01", "2022-12", { certifiedHours: { amount: "-5", unit: "hours", period: null, documentId: null } })] };
    expect(validateRecord("profile", p).join(" ")).toMatch(/non-negative/);
    // a v1 employment period without the field stays valid
    expect(validateRecord("profile", { ...newProfile(), employment: [job("e1", "2022-01", "2022-12")] })).toEqual([]);
  });
});

describe("readiness merge", () => {
  it("treats the same requirement for the same application as a duplicate and re-points evidence links", () => {
    const mineDoc = newDocument({ title: "Synthetic transcript", type: "transcript", availability: "available" });
    const theirsDoc = { ...newDocument({ title: "Synthetic transcript", type: "transcript", availability: "available" }) };
    const mine = emptyPlannerData();
    mine.documents.push(mineDoc);
    mine.readiness.push(newReadinessItem({ opportunityId: "PRG-A", area: "academic-profile", requirementKey: "academic:degree", requirementText: "Degree" }));
    const incoming = emptyPlannerData();
    incoming.documents.push(theirsDoc);
    incoming.readiness.push(newReadinessItem({ opportunityId: "PRG-A", area: "academic-profile", requirementKey: "academic:degree", requirementText: "Degree", state: "satisfied-with-evidence", evidenceDocumentIds: [theirsDoc.id] }));
    incoming.readiness.push(newReadinessItem({ opportunityId: "PRG-B", area: "gre", requirementKey: "gre", requirementText: "GRE", evidenceDocumentIds: [theirsDoc.id] }));
    const plan = planMerge(mine, incoming);
    expect(plan.readiness.duplicates).toHaveLength(1);
    expect(plan.readiness.added).toHaveLength(1);
    const ops = mergeOps(plan, { conflicts: "keep-mine", duplicates: "skip" });
    const added = ops.find((o) => o.type === "put" && o.store === "readiness") as unknown as { record: { evidenceDocumentIds: string[] } };
    expect(added.record.evidenceDocumentIds).toEqual([mineDoc.id]);
  });
});

describe("employment overlap and certified hours", () => {
  const today = "2026-12-25";

  it("finds overlapping periods and lists undated ones instead of assuming no overlap", () => {
    const r = employmentOverlaps([job("a", "2022-01", "2022-06"), job("b", "2022-06", "2022-12"), job("c", "2023-01", "2023-03"), job("d", null, "2023-01")], today);
    expect(r.overlaps).toEqual([{ a: "a", b: "b", months: 1 }]);
    expect(r.undated).toEqual(["d"]);
    expect(employmentOverlaps([job("cur", "2026-10", null, { current: true }), job("x", "2026-12", "2027-01")], today).overlaps).toEqual([{ a: "cur", b: "x", months: 1 }]);
  });

  it("adds certified figures exactly within one unit and only when the certified roles do not overlap", () => {
    const cert = (amount: string, unit: "hours" | "days" | "other" = "hours") => ({ certifiedHours: { amount, unit, period: null, documentId: null } });
    const separate = certifiedHoursSummary([job("a", "2021-01", "2021-12", cert("1000.5")), job("b", "2022-01", "2022-12", cert("450.25")), job("c", "2023-01", "2023-02")], today);
    expect(separate.totals).toEqual([{ unit: "hours", amount: "1450.75" }]);
    expect(separate.certified).toBe(2);
    expect(separate.notRecorded).toBe(1);
    const overlapping = certifiedHoursSummary([job("a", "2022-01", "2022-12", cert("1000")), job("b", "2022-06", "2023-06", cert("800"))], today);
    expect(overlapping.totals).toEqual([]);
    expect(overlapping.notAdded[0].reason).toMatch(/overlap/);
    const mixed = certifiedHoursSummary([job("a", "2021-01", "2021-12", cert("1000")), job("b", "2022-01", "2022-12", cert("200", "days")), job("c", "2023-01", "2023-12", cert("7", "other"))], today);
    expect(mixed.totals).toEqual(expect.arrayContaining([{ unit: "hours", amount: "1000" }, { unit: "days", amount: "200" }]));
    expect(mixed.notAdded.map((n) => n.unit)).toEqual(["other"]);
    // no certified figures: nothing is totalled (unknown, never zero)
    expect(certifiedHoursSummary([job("a", "2021-01", "2021-12", { weeklyHours: 40 })], today)).toEqual({ certified: 0, notRecorded: 1, totals: [], notAdded: [] });
  });
});

describe("course credits and readiness summary", () => {
  it("totals credits per recorded system only, never converting or mixing systems", () => {
    const t = creditTotals([
      newCourse({ title: "A", credits: { amount: "3", system: "Egyptian credit hours" } }),
      newCourse({ title: "B", credits: { amount: "2", system: "egyptian credit hours " } }),
      newCourse({ title: "C", credits: { amount: "7.5", system: "ECTS" } }),
      newCourse({ title: "D" }),
      newCourse({ title: "E", credits: { amount: "3 (lab)", system: "Egyptian credit hours" } }),
    ]);
    expect(t.bySystem).toEqual([
      { system: "Egyptian credit hours", amount: "5", courses: 2 },
      { system: "ECTS", amount: "7.5", courses: 1 },
    ]);
    expect(t.withoutCredits).toBe(1);
    expect(t.unparsed).toBe(1);
  });

  it("counts readiness items by saved state", () => {
    const s = readinessSummary([
      newReadinessItem({ area: "english", requirementKey: "k1", requirementText: "x" }),
      newReadinessItem({ area: "gre", requirementKey: "k2", requirementText: "y", state: "institutional-confirmation-required" }),
    ]);
    expect(s.total).toBe(2);
    expect(s.byState.unknown).toBe(1);
    expect(s.byState["institutional-confirmation-required"]).toBe(1);
    expect(s.byState["satisfied-with-evidence"]).toBe(0);
  });
});
