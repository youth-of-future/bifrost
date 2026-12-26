// The only module that touches IndexedDB. Components never talk to the database directly: they read the
// in-memory snapshot (useSyncExternalStore) and call the store's methods. Every multi-record change runs in
// one IndexedDB transaction, so it either completes entirely or leaves the database unchanged.
import { openDB } from "idb";
import type { IDBPDatabase } from "idb";
import { STORE_NAMES, V1_STORE_NAMES, emptyPlannerData, PLANNER_SCHEMA_VERSION } from "./types";
import type { PlannerData, StoreName } from "./types";

export const DB_NAME = "application-planner";
/** IndexedDB version == planner schema version. Each new version adds one step to `upgradeDb`. */
export const DB_VERSION = PLANNER_SCHEMA_VERSION;
const META = "meta";
const OPEN_TIMEOUT_MS = 8000;

export interface PlannerMeta {
  lastBackupAt: string | null;
  lastChangeAt: string | null;
  lastImport: { at: string; mode: "replace" | "merge"; fileName: string | null; added: number } | null;
  backupReminderDays: number;
  persistRequested: boolean | null;
}

export interface PlannerSnapshot {
  status: "loading" | "ready" | "unavailable";
  error: string | null;
  data: PlannerData;
  meta: PlannerMeta;
}

export type ChangeOp =
  | { type: "put"; store: StoreName; record: { id: string } }
  | { type: "delete"; store: StoreName; id: string }
  | { type: "clear"; store: StoreName };

const DEFAULT_META: PlannerMeta = { lastBackupAt: null, lastChangeAt: null, lastImport: null, backupReminderDays: 14, persistRequested: null };

/** Schema migrations, one step per version. Pure structural steps; record-level migrations of imported
 * backups live in backup.ts and share the same version numbers. */
export function upgradeDb(db: IDBPDatabase, oldVersion: number) {
  if (oldVersion < 1) {
    for (const s of V1_STORE_NAMES) db.createObjectStore(s, { keyPath: "id" });
    db.createObjectStore(META, { keyPath: "key" });
  }
  // 1 -> 2 (AP-09): two new, empty stores. Existing stores and records are not read or rewritten. The upgrade runs
  // inside IndexedDB's version-change transaction, so it either completes entirely or the database stays at v1.
  if (oldVersion < 2) {
    for (const s of ["courses", "readiness"] as const) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: "id" });
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

export class PlannerStore {
  private db: IDBPDatabase | null = null;
  private listeners = new Set<() => void>();
  private snapshot: PlannerSnapshot = { status: "loading", error: null, data: emptyPlannerData(), meta: DEFAULT_META };
  private dbName: string;

  constructor(dbName: string = DB_NAME) {
    this.dbName = dbName;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snapshot;

  private emit(next: Partial<PlannerSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    this.listeners.forEach((fn) => fn());
  }

  async init(): Promise<void> {
    if (this.db) return;
    if (typeof indexedDB === "undefined") {
      this.emit({ status: "unavailable", error: "This browser does not provide IndexedDB storage." });
      return;
    }
    try {
      this.db = await withTimeout(
        openDB(this.dbName, DB_VERSION, {
          upgrade: (db, oldVersion) => upgradeDb(db, oldVersion),
          blocking: () => this.db?.close(),
        }),
        OPEN_TIMEOUT_MS,
        "The browser did not open the planner storage (it may be blocked in this browsing mode).",
      );
      await this.reload();
    } catch (e) {
      this.db = null;
      this.emit({ status: "unavailable", error: e instanceof Error ? e.message : String(e) });
    }
  }

  close() {
    this.db?.close();
    this.db = null;
  }

  private requireDb(): IDBPDatabase {
    if (!this.db) throw new Error("Personal planner storage is not available.");
    return this.db;
  }

  private async reload(stores: StoreName[] = STORE_NAMES) {
    const db = this.requireDb();
    const tx = db.transaction([...stores, META], "readonly");
    const data = { ...this.snapshot.data };
    for (const s of stores) {
      const rows = await tx.objectStore(s).getAll();
      (data as Record<StoreName, unknown[]>)[s] = rows;
    }
    const metaRows = (await tx.objectStore(META).getAll()) as { key: string; value: unknown }[];
    await tx.done;
    const meta = { ...DEFAULT_META };
    for (const r of metaRows) (meta as Record<string, unknown>)[r.key] = r.value;
    this.emit({ status: "ready", error: null, data, meta });
  }

  /** Applies all operations in one transaction (all-or-nothing). `metaChanges` are written in the same
   * transaction. On any failure the transaction is aborted and the error rethrown; nothing is changed. */
  async apply(ops: ChangeOp[], metaChanges: Partial<PlannerMeta> = {}, opts: { touch?: boolean } = {}): Promise<void> {
    const db = this.requireDb();
    const stores = [...new Set(ops.map((o) => o.store))];
    const tx = db.transaction([...stores, META], "readwrite");
    const meta = opts.touch === false ? metaChanges : { lastChangeAt: new Date().toISOString(), ...metaChanges };
    let failure: unknown = null;
    // observe completion immediately so an abort is never an unhandled rejection
    const done = tx.done.catch((e) => void (failure ??= e));
    const pending: Promise<unknown>[] = [];
    const track = (p: Promise<unknown>) => pending.push(p.catch((e) => void (failure ??= e)));
    try {
      for (const op of ops) {
        const os = tx.objectStore(op.store);
        if (op.type === "put") track(os.put(op.record));
        else if (op.type === "delete") track(os.delete(op.id));
        else track(os.clear());
      }
      for (const [key, value] of Object.entries(meta)) track(tx.objectStore(META).put({ key, value }));
    } catch (e) {
      // a synchronous DataError (e.g. a record without a key): abort so no earlier write in this batch survives
      failure ??= e;
      try {
        tx.abort();
      } catch {
        /* already aborted */
      }
    }
    await Promise.all(pending);
    await done;
    if (failure) throw failure;
    await this.reload(stores);
  }

  put<T extends { id: string }>(store: StoreName, record: T) {
    return this.apply([{ type: "put", store, record }]);
  }

  remove(store: StoreName, id: string) {
    return this.apply([{ type: "delete", store, id }]);
  }

  setMeta(changes: Partial<PlannerMeta>) {
    return this.apply([], changes, { touch: false });
  }

  /** Clears every personal store and the metadata in one transaction. The shared catalogue is unaffected. */
  async resetAll(): Promise<void> {
    const db = this.requireDb();
    const tx = db.transaction([...STORE_NAMES, META], "readwrite");
    await Promise.all([...STORE_NAMES.map((s) => tx.objectStore(s).clear()), tx.objectStore(META).clear(), tx.done]);
    await this.reload();
  }
}
