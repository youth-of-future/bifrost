// AP-09.1: "This week", the Overview's weekly focus. A pure function over the public catalogue and the visitor's
// own planner: what falls due in the next seven days (today included) and what is already overdue. Dates are the
// calendar dates as recorded or as published; nothing is shifted between time zones, and an item without a date
// is never given one.
import type { ExplorerDataset } from "../types/explorer";
import type { PlannerData } from "./types";
import { OBLIGATION_LABEL, obligationOf } from "../data/deadlines";
import { myCatalogueEventIds, personalItems } from "./logic";

export type FocusKind = "official" | "task" | "target" | "referee" | "english-test";

export interface FocusItem {
  id: string;
  date: string;
  title: string;
  /** What kind of thing is due, in words (e.g. "Programme admission", "Task"). */
  label: string;
  kind: FocusKind;
  to: string;
  overdue: boolean;
}

export interface WeeklyFocus {
  /** Inclusive range: today and the six days after it. */
  from: string;
  to: string;
  items: FocusItem[];
  overdue: number;
  dueThisWeek: number;
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

const PERSONAL_LABEL: Record<string, string> = { task: "Task", target: "Personal target", referee: "Reference due", "english-test": "English test" };

export function weeklyFocus(data: ExplorerDataset, planner: PlannerData, today: string): WeeklyFocus {
  const to = addDaysIso(today, 6);
  const names = new Map<string, string>([...data.programmes.map((x) => [x.id, x.name] as const), ...(data.scholarships ?? []).map((x) => [x.id, x.name] as const)]);
  const mine = myCatalogueEventIds(data, planner);
  const items: FocusItem[] = [];
  for (const e of data.deadlines ?? []) {
    if (!mine.has(e.id) || e.localDate < today || e.localDate > to) continue;
    items.push({
      id: e.id,
      date: e.localDate,
      title: e.opportunityIds.map((id) => names.get(id)).filter(Boolean)[0] ?? e.description ?? e.id,
      label: OBLIGATION_LABEL[obligationOf(e)],
      kind: "official",
      to: `/calendar?view=agenda&event=${encodeURIComponent(e.id)}`,
      overdue: false,
    });
  }
  for (const i of personalItems(planner)) {
    if (i.done || i.date > to) continue;
    // Overdue applies to things the visitor must do; a past English test date is history, not an overdue item.
    if (i.date < today && i.kind === "english-test") continue;
    items.push({ id: i.id, date: i.date, title: i.title, label: PERSONAL_LABEL[i.kind] ?? "Item", kind: i.kind as FocusKind, to: i.to, overdue: i.date < today });
  }
  items.sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const overdue = items.filter((i) => i.overdue).length;
  return { from: today, to, items, overdue, dueThisWeek: items.length - overdue };
}
