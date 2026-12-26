import { useCallback, useState } from "react";
import { usePlannerStore } from "./plannerContext";
import type { ChangeOp } from "./store";
import type { StoreName } from "./types";
import { touched } from "./records";
import { validateRecord } from "./validate";

export interface ActionStatus {
  tone: "ok" | "problem";
  text: string;
}

function describeError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : e instanceof Error ? e.name : "";
  if (name === "QuotaExceededError") return "The browser's storage for this site is full. Export a backup, then remove records you no longer need.";
  return e instanceof Error ? e.message : String(e);
}

/** Save/delete helpers with a visible outcome. Failures never leave a partial write (the store uses one
 * transaction per action) and are reported in words, not swallowed. */
export function usePlannerActions() {
  const store = usePlannerStore();
  const [status, setStatus] = useState<ActionStatus | null>(null);

  const run = useCallback(async (fn: () => Promise<void>, okText: string): Promise<boolean> => {
    try {
      await fn();
      setStatus({ tone: "ok", text: okText });
      return true;
    } catch (e) {
      setStatus({ tone: "problem", text: `Not saved. ${describeError(e)}` });
      return false;
    }
  }, []);

  const save = useCallback(
    <T extends { id: string; updatedAt: string }>(storeName: StoreName, record: T, okText = "Saved in this browser.") =>
      run(async () => {
        // The same rules as backup import: anything saved can always be restored from a backup.
        const errors = validateRecord(storeName, touched(record));
        if (errors.length) throw new Error(`Please check: ${errors.slice(0, 3).join(" ")}`);
        await store.put(storeName, touched(record));
      }, okText),
    [run, store],
  );
  const remove = useCallback((storeName: StoreName, id: string, okText = "Deleted.") => run(() => store.remove(storeName, id), okText), [run, store]);
  const apply = useCallback((ops: ChangeOp[], okText: string) => run(() => store.apply(ops), okText), [run, store]);

  return { store, status, setStatus, run, save, remove, apply };
}
