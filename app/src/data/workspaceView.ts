// AP-09.1D (workspace package): pure view helpers for the Overview's personal sections and the calendar agenda.
// Presentation only. Dates are the calendar dates as recorded or as published; published times are read from the
// event exactly as stated (time and zone), nothing is converted here, and a date-only deadline never gets a time.
// The weekly window comes from weeklyFocus, so "This week" means the same thing everywhere.
import type { DeadlineEvent, ExplorerDataset } from "../types/explorer";
import type { PlannerData } from "../planner/types";
import { ACTIVE_STAGES, myCatalogueEventIds, personalItems } from "../planner/logic";
import { addDaysIso, weeklyFocus } from "../planner/weeklyFocus";
import type { FocusItem } from "../planner/weeklyFocus";
import { OBLIGATION_LABEL, ROUND_LABEL, compareEvents, obligationOf, roundKey, timeStatus } from "./deadlines";
import { daysBetween } from "./catalogue";

/** Open referee request states (the same set the planner treats as still pending). */
const REF_PENDING_EXCLUDED = new Set(["letter-received", "submission-owner-confirmed", "receipt-verified", "declined"]);

/** "15:00 EET" exactly as published, or null for a deadline without a published closing time. */
export function publishedTimeText(e: DeadlineEvent): string | null {
  if (timeStatus(e) === "date-only") return null;
  return `${e.localTime} ${e.timeZone ?? "(zone not stated)"}`;
}

/** The funding round in words, or null when the date is not a round (documents, results) or the source is silent. */
export function roundText(e: DeadlineEvent): string | null {
  const r = roundKey(e);
  return r === "none" || r === "not-stated" ? null : ROUND_LABEL[r];
}

/** The first named opportunity of an event, else its own description. */
function eventTitle(e: DeadlineEvent, names: Map<string, string>): string {
  return e.opportunityIds.map((id) => names.get(id)).filter(Boolean)[0] ?? e.description ?? e.id;
}

function nameIndex(data: ExplorerDataset): Map<string, string> {
  return new Map<string, string>([...data.programmes.map((x) => [x.id, x.name] as const), ...(data.scholarships ?? []).map((x) => [x.id, x.name] as const)]);
}

export interface OfficialDate {
  id: string;
  date: string;
  title: string;
  /** What is due, in words ("Programme admission"). */
  obligation: string;
  round: string | null;
  /** Published time and zone, or null when only a date is published. */
  time: string | null;
  /** True when the published zone is ambiguous and conversion is withheld (the event carries a zoneNote). */
  zoneUnclear: boolean;
  days: number | null;
  to: string;
}

function officialDate(e: DeadlineEvent, names: Map<string, string>, today: string): OfficialDate {
  return {
    id: e.id,
    date: e.localDate,
    title: eventTitle(e, names),
    obligation: OBLIGATION_LABEL[obligationOf(e)],
    round: roundText(e),
    time: publishedTimeText(e),
    zoneUnclear: timeStatus(e) === "ambiguous-zone",
    days: daysBetween(today, e.localDate),
    to: `/calendar?view=agenda&event=${encodeURIComponent(e.id)}`,
  };
}

/** Upcoming official dates (today included) for the visitor's shortlisted and applied opportunities, soonest first. */
export function myOfficialDates(data: ExplorerDataset, planner: PlannerData, today: string, limit = 6): { items: OfficialDate[]; total: number } {
  const mine = myCatalogueEventIds(data, planner);
  const names = nameIndex(data);
  const upcoming = (data.deadlines ?? []).filter((e) => mine.has(e.id) && e.localDate >= today).sort(compareEvents);
  return { items: upcoming.slice(0, limit).map((e) => officialDate(e, names, today)), total: upcoming.length };
}

export interface AgendaEntry extends FocusItem {
  /** Present for official dates: what is due, the round and the published time. */
  official: OfficialDate | null;
}

export interface OverviewAgenda {
  from: string;
  to: string;
  overdue: AgendaEntry[];
  today: AgendaEntry[];
  /** The rest of this week (tomorrow to the sixth day). */
  week: AgendaEntry[];
  /** The next few dated items after this week, so an empty week still shows what is coming. */
  later: AgendaEntry[];
  dueThisWeek: number;
  overdueCount: number;
}

const PERSONAL_LABEL: Record<string, string> = { task: "Task", target: "Personal target", referee: "Reference due", "english-test": "English test" };

/** Today, the rest of this week and what comes next, from the visitor's own dates and their opportunities' official
 *  dates. The week window and its items are weeklyFocus's; `later` continues with the same rules after it. */
export function overviewAgenda(data: ExplorerDataset, planner: PlannerData, today: string, laterLimit = 4): OverviewAgenda {
  const focus = weeklyFocus(data, planner, today);
  const names = nameIndex(data);
  const events = new Map((data.deadlines ?? []).map((e) => [e.id, e]));
  const withOfficial = (i: FocusItem): AgendaEntry => {
    const e = i.kind === "official" ? events.get(i.id) : undefined;
    return { ...i, official: e ? officialDate(e, names, today) : null };
  };
  const items = focus.items.map(withOfficial);

  const mine = myCatalogueEventIds(data, planner);
  const after: AgendaEntry[] = [];
  for (const e of data.deadlines ?? []) {
    if (!mine.has(e.id) || e.localDate <= focus.to) continue;
    const o = officialDate(e, names, today);
    after.push({ id: e.id, date: e.localDate, title: o.title, label: o.obligation, kind: "official", to: o.to, overdue: false, official: o });
  }
  for (const i of personalItems(planner)) {
    if (i.done || i.date <= focus.to) continue;
    after.push({ id: i.id, date: i.date, title: i.title, label: PERSONAL_LABEL[i.kind] ?? "Item", kind: i.kind, to: i.to, overdue: false, official: null });
  }
  after.sort((a, b) => a.date.localeCompare(b.date) || Number(a.kind === "official") - Number(b.kind === "official") || a.title.localeCompare(b.title));

  return {
    from: focus.from,
    to: focus.to,
    overdue: items.filter((i) => i.overdue),
    today: items.filter((i) => !i.overdue && i.date === today),
    week: items.filter((i) => !i.overdue && i.date > today),
    later: after.slice(0, laterLimit),
    dueThisWeek: focus.dueThisWeek,
    overdueCount: focus.overdue,
  };
}

/** The Overview headline in words: what needs the visitor this week, with nothing invented for an empty week. */
export function agendaHeadline(a: OverviewAgenda): string {
  const due = a.dueThisWeek;
  const late = a.overdueCount;
  if (due === 0 && late === 0) return "Nothing of yours falls due this week";
  const parts: string[] = [];
  if (late > 0) parts.push(`${late} overdue`);
  if (due > 0) parts.push(`${due} due this week`);
  return parts.join(", ");
}

export interface PrepItem {
  id: string;
  kind: "document" | "task" | "referee";
  title: string;
  /** Why it needs attention, in words ("Requested", "Translation needed"). */
  reasons: string[];
  date: string | null;
  overdue: boolean;
  to: string;
}

const AVAILABILITY_LABEL: Record<string, string> = {
  "in-preparation": "In preparation",
  requested: "Requested",
  "not-started": "Not started",
  unknown: "Availability unknown",
};

/** What still needs preparing: documents not yet in hand (or needing translation or certification), open tasks and
 *  pending referee requests. Nothing is inferred: each reason is a status the visitor recorded. */
export function preparationItems(planner: PlannerData, today: string): { documents: PrepItem[]; tasks: PrepItem[]; referees: PrepItem[] } {
  const documents: PrepItem[] = planner.documents
    .map((d) => {
      const reasons = [
        d.availability !== "available" ? AVAILABILITY_LABEL[d.availability] ?? d.availability : null,
        d.translation === "needed" ? "Translation needed" : d.translation === "in-progress" ? "Translation in progress" : null,
        d.certification === "needed" ? "Certification needed" : d.certification === "in-progress" ? "Certification in progress" : null,
        d.expiryDate && d.expiryDate < today ? "Expired" : null,
      ].filter((x): x is string => !!x);
      return { id: d.id, kind: "document" as const, title: d.title, reasons, date: null, overdue: false, to: "/documents" };
    })
    .filter((d) => d.reasons.length > 0)
    .sort((a, b) => a.title.localeCompare(b.title));
  const tasks: PrepItem[] = planner.tasks
    .filter((t) => t.status === "open" || t.status === "in-progress")
    .map((t) => {
      const date = t.dueDate?.slice(0, 10) ?? null;
      return {
        id: t.id,
        kind: "task" as const,
        title: t.title,
        reasons: [t.kind === "target" ? "Personal target" : "Task", t.status === "in-progress" ? "In progress" : null].filter((x): x is string => !!x),
        date,
        overdue: !!date && date < today,
        to: "/tasks",
      };
    })
    .sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : a.title.localeCompare(b.title)));
  const refName = new Map(planner.referees.map((r) => [r.id, r.name]));
  const referees: PrepItem[] = planner.refereeRequests
    .filter((r) => !REF_PENDING_EXCLUDED.has(r.status))
    .map((r) => {
      const date = r.dueDate?.slice(0, 10) ?? null;
      return { id: r.id, kind: "referee" as const, title: `Follow up: ${refName.get(r.refereeId) ?? "referee"}`, reasons: ["Referee request"], date, overdue: !!date && date < today, to: "/referees" };
    })
    .sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : a.title.localeCompare(b.title)));
  return { documents, tasks, referees };
}

/** Applications at an active stage, in stored order (callers sort them). */
export function activeApplications(planner: PlannerData) {
  return planner.applications.filter((a) => ACTIVE_STAGES.includes(a.stage));
}

/** "Today", "Tomorrow", "Mon 28 Dec": a short day label for agenda rows (calendar dates, no time zone shift). */
export function shortDayLabel(date: string, today: string): string {
  const d = daysBetween(today, date);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  const [y, m, day] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Re-exported so callers need only this module for the window arithmetic. */
export { addDaysIso };
