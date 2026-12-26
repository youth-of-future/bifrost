import { useNavigate } from "react-router-dom";
import { usePlannerIndex } from "../../planner/usePlannerIndex";
import { usePlannerActions } from "../../planner/usePlannerActions";
import { newApplication } from "../../planner/records";
import type { CatalogueScholarship } from "../../types/explorer";

/** Start an application record for one programme or scheme from its profile, carrying over the shortlist entry's
 * intake and chosen funding routes, then open it. Writes only to this browser's planner. */
export function useStartApplication({ id, kind, label, intake, routes }: { id: string; kind: "programme" | "scholarship"; label: string; intake: string | null; routes: CatalogueScholarship[] }) {
  const index = usePlannerIndex();
  const { save, status } = usePlannerActions();
  const navigate = useNavigate();
  async function start() {
    const entry = index?.shortlistById.get(id) ?? null;
    const app = newApplication({
      opportunityId: id,
      kind,
      labelSnapshot: label,
      intake: entry?.intake ?? intake,
      shortlistId: entry?.id ?? null,
      fundingRoutes: (entry?.fundingRouteIds ?? []).map((rid) => ({ id: rid, label: routes.find((r) => r.id === rid)?.name ?? rid, decision: "not-applied" as const, notes: null })),
    });
    if (await save("applications", app, "Application created.")) navigate(`/applications/${app.id}`);
  }
  return { start, status };
}
