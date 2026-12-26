// Deadline-based ordering for discovery (AP-07/08 brief section 4). Built only from the typed public deadline feed:
// an event's obligation (programme admission, scholarship application, supporting documents, ...) and its funding
// round (general admission, self-funded, full-scholarship, ...) are the generator's own classifications and are never
// re-derived from text. Past dates are never "upcoming"; entries with no upcoming date go last; ties break by name
// and then by stable id, so the order is deterministic. Nothing here ranks suitability.
import type { DeadlineEvent, Deadline, ExplorerDataset } from "../types/explorer";
import { nameSortKey } from "./catalogue";
import { OBLIGATION_LABEL, ROUND_LABEL, obligationOf, roundKey } from "./deadlines";

/** Obligations that are an application for the programme itself (any round: general admission, self-funded,
 * or a programme-level funding round such as a consortium's scholarship round). */
const PROGRAMME_APPLICATION = new Set(["programme-admission", "scholarship-application"]);
/** Funding-relevant rounds on a programme's own events. */
const FUNDED_ROUNDS = new Set(["full-scholarship", "other-scholarship"]);

export interface RelevantDeadline {
  event: DeadlineEvent;
  /** Where the date comes from, in words: e.g. "Programme admission · Self-funded round" or "Linked scheme: X". */
  label: string;
  /** True when the date belongs to a separate linked scholarship scheme, not to the programme's own application. */
  viaScheme: boolean;
}

const timeKey = (e: DeadlineEvent) => `${e.localDate}T${e.localTime ?? "99:99"}`;

function earliest(list: RelevantDeadline[]): RelevantDeadline | null {
  return list.slice().sort((a, b) => timeKey(a.event).localeCompare(timeKey(b.event)) || a.event.id.localeCompare(b.event.id))[0] ?? null;
}

function roundSuffix(e: DeadlineEvent): string {
  const r = roundKey(e);
  return r === "none" ? "" : ` · ${ROUND_LABEL[r]}`;
}

export interface DeadlineIndex {
  /** Next programme application date (admission or a programme-level funding round). */
  programmeApplication: Map<string, RelevantDeadline>;
  /** Next funding-relevant date for a programme: its own funded rounds, scholarship-application events on the
   * programme, or the scholarship-application date of a linked scheme. */
  programmeFunding: Map<string, RelevantDeadline>;
  /** Next scholarship-application date of a scheme. */
  scholarshipApplication: Map<string, RelevantDeadline>;
}

export function buildDeadlineIndex(data: ExplorerDataset, today: string): DeadlineIndex {
  const upcoming = (data.deadlines ?? []).filter((e) => e.localDate >= today);
  const byOpp = new Map<string, DeadlineEvent[]>();
  for (const e of upcoming) for (const id of e.opportunityIds) byOpp.set(id, [...(byOpp.get(id) ?? []), e]);
  const schemeName = new Map((data.scholarships ?? []).map((s) => [s.id, s.name]));

  const scholarshipApplication = new Map<string, RelevantDeadline>();
  for (const s of data.scholarships ?? []) {
    const own = (byOpp.get(s.id) ?? []).filter((e) => obligationOf(e) === "scholarship-application");
    const best = earliest(own.map((event) => ({ event, label: `${OBLIGATION_LABEL["scholarship-application"]}${roundSuffix(event)}`, viaScheme: false })));
    if (best) scholarshipApplication.set(s.id, best);
  }

  const linksByProgramme = new Map<string, string[]>();
  for (const l of data.fundingLinks ?? []) linksByProgramme.set(l.programmeId, [...(linksByProgramme.get(l.programmeId) ?? []), l.scholarshipId]);

  const programmeApplication = new Map<string, RelevantDeadline>();
  const programmeFunding = new Map<string, RelevantDeadline>();
  for (const p of data.programmes) {
    const own = byOpp.get(p.id) ?? [];
    const app = earliest(
      own
        .filter((e) => PROGRAMME_APPLICATION.has(obligationOf(e)))
        .map((event) => ({ event, label: `${OBLIGATION_LABEL[obligationOf(event)]}${roundSuffix(event)}`, viaScheme: false })),
    );
    if (app) programmeApplication.set(p.id, app);
    const funding: RelevantDeadline[] = own
      .filter((e) => obligationOf(e) === "scholarship-application" || (obligationOf(e) === "programme-admission" && FUNDED_ROUNDS.has(roundKey(e))))
      .map((event) => ({ event, label: `${OBLIGATION_LABEL[obligationOf(event)]}${roundSuffix(event)}`, viaScheme: false }));
    for (const sid of new Set(linksByProgramme.get(p.id) ?? [])) {
      const s = scholarshipApplication.get(sid);
      if (s) funding.push({ event: s.event, label: `Linked scheme: ${schemeName.get(sid) ?? sid}`, viaScheme: true });
    }
    const f = earliest(funding);
    if (f) programmeFunding.set(p.id, f);
  }
  return { programmeApplication, programmeFunding, scholarshipApplication };
}

/** A feed event in the shape the card's deadline display expects. */
export function asDisplayDeadline(r: RelevantDeadline | null | undefined): Deadline | null {
  if (!r) return null;
  const e = r.event;
  return {
    purpose: r.label,
    date: e.localDate,
    time: e.localTime,
    timeZone: e.timeZone,
    opensOn: null,
    verified: e.class === "confirmed",
    claimIds: e.claimIds,
  };
}

/** Soonest first; entries without an upcoming date last; ties by name, then id. Stable and deterministic. */
export function sortBySoonest<T extends { id: string; name: string }>(items: T[], dateOf: (item: T) => RelevantDeadline | undefined | null): T[] {
  return items
    .map((item) => ({ item, key: dateOf(item) ? timeKey(dateOf(item)!.event) : null, name: nameSortKey(item.name) }))
    .sort((a, b) => {
      if (a.key && b.key && a.key !== b.key) return a.key.localeCompare(b.key);
      if (a.key && !b.key) return -1;
      if (!a.key && b.key) return 1;
      return a.name.localeCompare(b.name) || a.item.id.localeCompare(b.item.id);
    })
    .map((x) => x.item);
}

export function sortByName<T extends { id: string; name: string }>(items: T[]): T[] {
  return items.slice().sort((a, b) => nameSortKey(a.name).localeCompare(nameSortKey(b.name)) || a.id.localeCompare(b.id));
}
