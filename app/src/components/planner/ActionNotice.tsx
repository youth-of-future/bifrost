import type { ActionStatus } from "../../planner/usePlannerActions";
import { StatusIndicator } from "../ui/StatusIndicator";

/** Outcome of the last save or delete, announced politely to assistive technology. */
export function ActionNotice({ status }: { status: ActionStatus | null }) {
  return (
    <div className="ap-action-notice" role="status" aria-live="polite">
      {status && <StatusIndicator tone={status.tone === "ok" ? "ok" : "problem"}>{status.text}</StatusIndicator>}
    </div>
  );
}
