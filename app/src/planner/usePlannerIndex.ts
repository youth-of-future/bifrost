import { useMemo } from "react";
import { usePlanner } from "./plannerContext";
import type { PersonalIndex } from "../data/insights";
import type { ApplicationRecord, ShortlistEntry } from "./types";

/** Look-ups over the visitor's own planner, keyed by public catalogue id. Returns null until storage is ready,
 * so catalogue pages render immediately and personal markers appear when the planner opens. */
export function usePlannerIndex() {
  const planner = usePlanner();
  return useMemo(() => {
    if (planner.status !== "ready") return null;
    const shortlistById = new Map<string, ShortlistEntry>();
    planner.data.shortlist.forEach((s) => shortlistById.set(s.opportunityId, s));
    const applicationsById = new Map<string, ApplicationRecord[]>();
    planner.data.applications.forEach((a) => applicationsById.set(a.opportunityId, [...(applicationsById.get(a.opportunityId) ?? []), a]));
    const personal: PersonalIndex = {
      shortlisted: new Set(shortlistById.keys()),
      applicationStage: new Map([...applicationsById].map(([id, apps]) => [id, apps[apps.length - 1].stage])),
    };
    return { data: planner.data, meta: planner.meta, shortlistById, applicationsById, personal };
  }, [planner]);
}
