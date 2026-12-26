import type { ReactNode } from "react";
import { DatabaseZap } from "lucide-react";
import { usePlanner } from "../../planner/plannerContext";
import { LoadingState } from "../LoadingState";
import { EmptyState } from "../EmptyState";

/** Renders personal-planner content only when browser storage is ready. The shared catalogue never waits
 * for this; only personal pages and widgets do. */
export function PlannerGate({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const planner = usePlanner();
  if (planner.status === "loading") return compact ? null : <LoadingState label="Opening your planner in this browser" />;
  if (planner.status === "unavailable")
    return (
      <EmptyState
        icon={<DatabaseZap size={22} />}
        title="Personal planner unavailable in this browser mode"
        message={`The catalogue still works, but personal records cannot be saved here. ${planner.error ?? ""} Private browsing or strict storage settings can cause this.`}
      />
    );
  return <>{children}</>;
}
