import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { DatabaseBackup, X } from "lucide-react";
import { usePlanner } from "../../planner/plannerContext";
import { recordCount } from "../../planner/types";
import { backupDue } from "../../planner/reminders";

/** A quiet, dismissible reminder to save a backup. Dismissal lasts for this visit only. */
export function BackupReminder() {
  const planner = usePlanner();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const [now] = useState(() => new Date());
  if (planner.status !== "ready" || dismissed || location.pathname.startsWith("/settings/")) return null;
  if (!backupDue(planner.meta, recordCount(planner.data), now)) return null;
  return (
    <div className="ap-reminder" role="status">
      <DatabaseBackup size={16} aria-hidden="true" />
      <span>
        {planner.meta.lastBackupAt ? "Your planner changed since the last backup." : "Your planner is saved only in this browser."} <Link to="/settings/backup">Save a backup</Link>
      </span>
      <button type="button" className="ap-iconlink" aria-label="Dismiss backup reminder" onClick={() => setDismissed(true)}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
