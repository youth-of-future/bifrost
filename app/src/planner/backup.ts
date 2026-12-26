// Versioned JSON backups: export, validation, preview, replace and merge plans, CSV export.
// Nothing is written to the database here - these are pure functions producing change operations, which the
// store applies in a single transaction. An invalid or corrupted file is rejected before anything is written.
import { PLANNER_SCHEMA_VERSION, STORE_LABEL, STORE_NAMES, emptyPlannerData } from "./types";
import type { PlannerData, StoreName } from "./types";
import { splitUnknownFields, validateRecord } from "./validate";
import type { ChangeOp } from "./store";

export const BACKUP_FORMAT = "application-planner-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  app: { catalogueSnapshot: string | null; note?: string };
  counts: Record<string, number>;
  stores: PlannerData;
  sha256: string;
}

// ---------- canonical form and checksum ----------

/** JSON with object keys sorted at every level and no whitespace: the same data always gives the same text
 * (the private migration script produces the identical form in Python). */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function storeCounts(data: PlannerData): Record<string, number> {
  return Object.fromEntries(STORE_NAMES.map((s) => [s, data[s].length]));
}

export async function buildBackup(data: PlannerData, opts: { catalogueSnapshot: string | null; now?: Date }): Promise<BackupFile> {
  const stores = Object.fromEntries(STORE_NAMES.map((s) => [s, [...data[s]].sort((a, b) => a.id.localeCompare(b.id))])) as unknown as PlannerData;
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: PLANNER_SCHEMA_VERSION,
    exportedAt: (opts.now ?? new Date()).toISOString(),
    app: { catalogueSnapshot: opts.catalogueSnapshot },
    counts: storeCounts(stores),
    stores,
    sha256: await sha256Hex(canonicalJson(stores)),
  };
}

export function backupFileName(now: Date = new Date()): string {
  return `application-planner-backup-${now.toISOString().slice(0, 10)}.json`;
}

// ---------- migrations of imported files ----------

/** Record-level migrations of backup contents, keyed by the version they upgrade FROM. Each schema change adds
 * one pure step here and one in store.ts. Steps never drop or rewrite a record: they only add what the newer
 * schema expects. */
export const BACKUP_MIGRATIONS: Record<number, (stores: Record<string, unknown[]>) => Record<string, unknown[]>> = {
  // 1 -> 2 (AP-09): the `courses` and `readiness` stores start empty; `certifiedHours` on employment is optional
  // and stays absent (not recorded). A schema-1 file never contains these stores, so anything there is kept as is.
  1: (stores) => ({ ...stores, courses: stores.courses ?? [], readiness: stores.readiness ?? [] }),
};

export function migrateStores(stores: Record<string, unknown[]>, fromVersion: number): Record<string, unknown[]> {
  let out = stores;
  for (let v = fromVersion; v < PLANNER_SCHEMA_VERSION; v++) {
    const step = BACKUP_MIGRATIONS[v];
    if (!step) throw new Error(`No migration from planner schema version ${v}.`);
    out = step(out);
  }
  return out;
}

// ---------- validation ----------

export interface ParsedBackup {
  ok: boolean;
  errors: string[];
  warnings: string[];
  data: PlannerData | null;
  meta: { exportedAt: string | null; schemaVersion: number | null; catalogueSnapshot: string | null };
  counts: Record<string, number>;
  /** Catalogue ids referenced by the file that the current catalogue does not contain (kept, flagged). */
  missingCatalogueIds: string[];
}

const REF_FIELDS: { store: StoreName; field: string; target: StoreName }[] = [
  { store: "tasks", field: "applicationId", target: "applications" },
  { store: "expenses", field: "applicationId", target: "applications" },
  { store: "refereeRequests", field: "applicationId", target: "applications" },
  { store: "refereeRequests", field: "refereeId", target: "referees" },
  { store: "assessments", field: "applicationId", target: "applications" },
  { store: "englishEvidence", field: "documentId", target: "documents" },
  { store: "applications", field: "shortlistId", target: "shortlist" },
  { store: "readiness", field: "applicationId", target: "applications" },
];

export async function parseBackup(
  text: string,
  opts: { catalogueIds?: Set<string>; byteLength?: number } = {},
): Promise<ParsedBackup> {
  const fail = (errors: string[]): ParsedBackup => ({
    ok: false,
    errors,
    warnings: [],
    data: null,
    meta: { exportedAt: null, schemaVersion: null, catalogueSnapshot: null },
    counts: {},
    missingCatalogueIds: [],
  });
  const size = opts.byteLength ?? new TextEncoder().encode(text).length;
  if (size > MAX_BACKUP_BYTES) return fail([`The file is ${(size / 1048576).toFixed(1)} MB; the limit is 5 MB.`]);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail(["The file is not valid JSON. It may be damaged or not a planner backup."]);
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail(["The file is not a planner backup."]);
  const f = raw as Record<string, unknown>;
  if (f.format !== BACKUP_FORMAT) return fail(["The file is not a Bifrost (Application Planner) backup (unknown format)."]);
  if (f.formatVersion !== BACKUP_FORMAT_VERSION) return fail([`Unsupported backup format version ${String(f.formatVersion)}.`]);
  if (typeof f.schemaVersion !== "number" || !Number.isInteger(f.schemaVersion)) return fail(["The backup has no valid schema version."]);
  if (f.schemaVersion > PLANNER_SCHEMA_VERSION)
    return fail([`The backup was made by a newer version of the planner (schema ${f.schemaVersion}; this version reads up to ${PLANNER_SCHEMA_VERSION}).`]);
  if (typeof f.stores !== "object" || f.stores === null || Array.isArray(f.stores)) return fail(["The backup has no stores section."]);
  if (typeof f.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(f.sha256)) return fail(["The backup has no integrity checksum."]);
  const actual = await sha256Hex(canonicalJson(f.stores));
  if (actual !== f.sha256) return fail(["The integrity check failed: the file was changed or damaged after it was exported. Nothing was imported."]);

  const errors: string[] = [];
  const warnings: string[] = [];
  const rawStores = f.stores as Record<string, unknown>;
  for (const k of Object.keys(rawStores)) {
    if (!(STORE_NAMES as string[]).includes(k)) warnings.push(`Unknown section "${k}" was ignored.`);
  }
  let migrated: Record<string, unknown[]>;
  try {
    const known = Object.fromEntries(STORE_NAMES.map((s) => [s, rawStores[s] ?? []])) as Record<string, unknown[]>;
    for (const s of STORE_NAMES) if (!Array.isArray(known[s])) errors.push(`Section "${s}" must be a list.`);
    if (errors.length) return fail(errors);
    migrated = migrateStores(known, f.schemaVersion);
  } catch (e) {
    return fail([e instanceof Error ? e.message : String(e)]);
  }
  const data = emptyPlannerData();
  for (const s of STORE_NAMES) {
    const ids = new Set<string>();
    migrated[s].forEach((rec, i) => {
      const errs = validateRecord(s, rec, `${s}[${i}]`);
      if (errs.length) {
        errors.push(...errs);
        return;
      }
      const r = splitUnknownFields(s, rec as Record<string, unknown>) as unknown as { id: string };
      if (ids.has(r.id)) errors.push(`${s}[${i}].id "${r.id}" appears twice.`);
      ids.add(r.id);
      (data[s] as unknown[]).push(r);
    });
  }
  if (data.profile.length > 1) errors.push("A backup may contain at most one profile.");
  if (errors.length) return fail(errors.slice(0, 25).concat(errors.length > 25 ? [`...and ${errors.length - 25} more problems.`] : []));

  // referential checks inside the file: dangling links are reported, not silently dropped
  for (const { store, field, target } of REF_FIELDS) {
    const targets = new Set(data[target].map((r) => r.id));
    for (const r of data[store] as unknown as Record<string, unknown>[]) {
      const v = r[field];
      if (typeof v === "string" && !targets.has(v)) warnings.push(`${STORE_LABEL[store]}: a record links to a missing ${STORE_LABEL[target].toLowerCase()} entry (${v}).`);
    }
  }
  const catalogueRefs = new Set<string>([
    ...data.shortlist.map((r) => r.opportunityId),
    ...data.applications.map((r) => r.opportunityId),
    ...data.shortlist.flatMap((r) => r.fundingRouteIds),
    ...data.applications.flatMap((r) => r.fundingRoutes.map((f) => f.id).filter((x): x is string => !!x)),
  ]);
  const missingCatalogueIds = opts.catalogueIds ? [...catalogueRefs].filter((id) => !opts.catalogueIds!.has(id)).sort() : [];
  if (missingCatalogueIds.length)
    warnings.push(`${missingCatalogueIds.length} catalogue reference(s) are not in the current catalogue; they are kept with their saved labels.`);
  const app = (f.app ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    errors: [],
    warnings,
    data,
    meta: {
      exportedAt: typeof f.exportedAt === "string" ? f.exportedAt : null,
      schemaVersion: f.schemaVersion,
      catalogueSnapshot: typeof app.catalogueSnapshot === "string" ? app.catalogueSnapshot : null,
    },
    counts: storeCounts(data),
    missingCatalogueIds,
  };
}

// ---------- replace ----------

export function replaceOps(data: PlannerData): ChangeOp[] {
  const ops: ChangeOp[] = STORE_NAMES.map((store) => ({ type: "clear" as const, store }));
  for (const s of STORE_NAMES) for (const record of data[s]) ops.push({ type: "put", store: s, record });
  return ops;
}

// ---------- merge ----------

type AnyRec = { id: string } & Record<string, unknown>;

const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : v === null || v === undefined ? "" : JSON.stringify(v));

export const NATURAL_KEY: Record<StoreName, (r: AnyRec) => string> = {
  profile: () => "profile",
  shortlist: (r) => [r.opportunityId, norm(r.intake), [...((r.fundingRouteIds as string[]) ?? [])].sort().join("+")].join("|"),
  applications: (r) => [r.opportunityId, norm(r.intake)].join("|"),
  documents: (r) => [norm(r.title), r.type].join("|"),
  englishEvidence: (r) => [r.kind, norm(r.testType), r.testDate ?? "", norm(r.title)].join("|"),
  referees: (r) => norm(r.name) as string,
  refereeRequests: (r) => [r.refereeId, r.applicationId ?? "", norm(r.purpose)].join("|"),
  tasks: (r) => [norm(r.title), r.dueDate ?? "", r.applicationId ?? ""].join("|"),
  expenses: (r) => {
    const m = (r.money ?? {}) as { amount?: string; currency?: string };
    return [r.date ?? "", m.amount, m.currency, r.category, r.applicationId ?? ""].join("|");
  },
  exchangeRates: (r) => [r.from, r.to, r.rateDate ?? ""].join("|"),
  assessments: (r) => [r.opportunityId, r.applicationId ?? "", r.requirementKey].join("|"),
  courses: (r) => [r.qualificationId ?? "", norm(r.code), norm(r.title), norm(r.term)].join("|"),
  readiness: (r) => [r.opportunityId ?? "", r.applicationId ?? "", r.requirementKey].join("|"),
};

export interface StoreMergePlan {
  added: AnyRec[];
  identical: number;
  conflicts: { mine: AnyRec; theirs: AnyRec }[];
  duplicates: { mine: AnyRec; theirs: AnyRec }[];
}

export type MergePlan = Record<StoreName, StoreMergePlan>;

const comparable = (r: AnyRec) => canonicalJson({ ...r, createdAt: undefined, updatedAt: undefined });

export function planMerge(current: PlannerData, incoming: PlannerData): MergePlan {
  const plan = {} as MergePlan;
  for (const s of STORE_NAMES) {
    const mineById = new Map((current[s] as unknown as AnyRec[]).map((r) => [r.id, r]));
    const mineByKey = new Map((current[s] as unknown as AnyRec[]).map((r) => [NATURAL_KEY[s](r), r]));
    const p: StoreMergePlan = { added: [], identical: 0, conflicts: [], duplicates: [] };
    for (const theirs of incoming[s] as unknown as AnyRec[]) {
      const mine = mineById.get(theirs.id);
      if (mine) {
        if (comparable(mine) === comparable(theirs)) p.identical++;
        else p.conflicts.push({ mine, theirs });
        continue;
      }
      const dup = mineByKey.get(NATURAL_KEY[s](theirs));
      if (dup) p.duplicates.push({ mine: dup, theirs });
      else p.added.push(theirs);
    }
    plan[s] = p;
  }
  return plan;
}

export interface MergeChoices {
  /** Same id, different content. Default "keep-mine"; newest-wins is never applied silently. */
  conflicts: "keep-mine" | "take-imported";
  /** Same natural key under a different id. Default "skip" (links in imported records are re-pointed). */
  duplicates: "skip" | "import-both";
}

export function mergeSummary(plan: MergePlan) {
  return STORE_NAMES.reduce(
    (acc, s) => ({
      added: acc.added + plan[s].added.length,
      identical: acc.identical + plan[s].identical,
      conflicts: acc.conflicts + plan[s].conflicts.length,
      duplicates: acc.duplicates + plan[s].duplicates.length,
    }),
    { added: 0, identical: 0, conflicts: 0, duplicates: 0 },
  );
}

/** Re-points links in imported records from a skipped duplicate to the existing record that stands for it. */
function remapRefs(store: StoreName, r: AnyRec, idMap: Map<string, string>): AnyRec {
  const m = (v: unknown) => (typeof v === "string" && idMap.has(v) ? idMap.get(v)! : v);
  const out: AnyRec = { ...r };
  for (const f of ["applicationId", "refereeId", "documentId", "shortlistId", "refereeRequestId"]) if (f in out) out[f] = m(out[f]);
  if (store === "documents" && Array.isArray(out.applicationIds)) out.applicationIds = (out.applicationIds as string[]).map((x) => m(x) as string);
  if (store === "readiness" && Array.isArray(out.evidenceDocumentIds)) out.evidenceDocumentIds = (out.evidenceDocumentIds as string[]).map((x) => m(x) as string);
  if (store === "applications" && Array.isArray(out.requirements))
    out.requirements = (out.requirements as AnyRec[]).map((q) => ({ ...q, documentId: m(q.documentId), refereeRequestId: m(q.refereeRequestId) }));
  return out;
}

export function mergeOps(plan: MergePlan, choices: MergeChoices): ChangeOp[] {
  const idMap = new Map<string, string>();
  if (choices.duplicates === "skip") for (const s of STORE_NAMES) for (const d of plan[s].duplicates) idMap.set(d.theirs.id, d.mine.id);
  const ops: ChangeOp[] = [];
  for (const s of STORE_NAMES) {
    const p = plan[s];
    const write = (r: AnyRec) => ops.push({ type: "put", store: s, record: remapRefs(s, r, idMap) });
    p.added.forEach(write);
    if (choices.conflicts === "take-imported") p.conflicts.forEach((c) => write(c.theirs));
    if (choices.duplicates === "import-both") p.duplicates.forEach((d) => write(d.theirs));
  }
  return ops;
}

// ---------- CSV export ----------

function csvCell(v: unknown): string {
  let s: string;
  if (v === null || v === undefined) s = "";
  else if (Array.isArray(v)) s = v.every((x) => typeof x !== "object" || x === null) ? v.join("; ") : JSON.stringify(v);
  else if (typeof v === "object") s = JSON.stringify(v);
  else s = String(v);
  // neutralise spreadsheet formulas (CSV injection) and quote when needed
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One CSV per store, UTF-8 with BOM for Excel. Money is split into amount and currency columns. */
export function storeToCsv(records: unknown[]): string {
  const rows = (records as Record<string, unknown>[]).map((r) => {
    const flat: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === "money" && v && typeof v === "object") {
        flat.amount = (v as Record<string, unknown>).amount;
        flat.currency = (v as Record<string, unknown>).currency;
      } else flat[k] = v;
    }
    return flat;
  });
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
  return `\ufeff${lines.join("\r\n")}\r\n`;
}
