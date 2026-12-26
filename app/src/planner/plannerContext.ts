import { createContext, useContext, useSyncExternalStore } from "react";
import type { PlannerStore, PlannerSnapshot } from "./store";

export const PlannerContext = createContext<PlannerStore | null>(null);

export function usePlannerStore(): PlannerStore {
  const store = useContext(PlannerContext);
  if (!store) throw new Error("usePlannerStore must be used inside <PlannerProvider>");
  return store;
}

export function usePlanner(): PlannerSnapshot {
  const store = usePlannerStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
