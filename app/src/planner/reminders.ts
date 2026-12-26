import type { PlannerMeta } from "./store";

/** True when a backup reminder should show: there is planner data, reminders are on, and either no backup was
 * ever saved or the planner changed after the last backup and the reminder interval has passed. */
export function backupDue(meta: PlannerMeta, recordTotal: number, now: Date): boolean {
  if (recordTotal === 0 || meta.backupReminderDays <= 0) return false;
  if (!meta.lastBackupAt) return true;
  if (!meta.lastChangeAt || meta.lastChangeAt <= meta.lastBackupAt) return false;
  const days = (now.getTime() - Date.parse(meta.lastBackupAt)) / 86_400_000;
  return days >= meta.backupReminderDays;
}
