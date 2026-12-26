import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { PlannerStore } from "./store";
import { PlannerContext } from "./plannerContext";

/** Owns the single PlannerStore for the app. Opening storage never blocks the shared catalogue: while it
 * loads (or if it is unavailable) every catalogue page keeps working. */
export function PlannerProvider({ children, store: injected }: { children: ReactNode; store?: PlannerStore }) {
  const [store] = useState(() => injected ?? new PlannerStore());
  useEffect(() => {
    void store.init();
  }, [store]);
  return <PlannerContext.Provider value={store}>{children}</PlannerContext.Provider>;
}
