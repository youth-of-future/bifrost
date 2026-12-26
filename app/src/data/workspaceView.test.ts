import { describe, expect, it } from "vitest";
import { agendaHeadline, myOfficialDates, overviewAgenda, preparationItems, publishedTimeText, roundText, shortDayLabel } from "./workspaceView";
import { emptyPlannerData } from "../planner/types";
import { newDocument, newReferee, newRefereeRequest, newShortlistEntry, newTask } from "../planner/records";
import { makeDataset, makeEvent } from "../tests/fixtures";

const TODAY = "2026-12-26";

const timed = { dateOnly: false, localTime: "15:00", timeZone: "EET", utc: "2027-01-05T13:00:00Z" } as const;

describe("published time text", () => {
  it("never gives a date-only deadline a time", () => {
    expect(publishedTimeText(makeEvent())).toBeNull();
    expect(publishedTimeText(makeEvent({ dateOnly: true, localTime: "23:59", timeZone: "CET" }))).toBeNull();
  });
  it("shows the published time and zone exactly as stated, without converting", () => {
    expect(publishedTimeText(makeEvent({ ...timed }))).toBe("15:00 EET");
    expect(publishedTimeText(makeEvent({ dateOnly: false, localTime: "12:00", timeZone: null, utc: null }))).toBe("12:00 (zone not stated)");
  });
  it("names the funding round only when there is one", () => {
    expect(roundText(makeEvent({ kind: "documents" }))).toBeNull();
    expect(roundText(makeEvent({ roundFunding: "full-scholarship" } as never))).not.toBeNull();
  });
});

describe("official dates for the visitor's opportunities", () => {
  it("lists only shortlisted or applied opportunities' upcoming dates, soonest first, and flags an unclear zone", () => {
    const data = makeDataset([{ id: "PRG-A", name: "Alpha Data Science" }]);
    data.deadlines = [
      makeEvent({ id: "DL-PAST", localDate: "2026-12-01" }),
      makeEvent({ id: "DL-LATE", localDate: "2027-02-01" }),
      makeEvent({ id: "DL-SOON", localDate: "2027-01-05", ...timed }),
      makeEvent({ id: "DL-ZONE", localDate: "2027-01-10", dateOnly: false, localTime: "23:59", timeZone: "CEST", utc: null, zoneNote: "likely page error" } as never),
      makeEvent({ id: "DL-OTHER", localDate: "2027-01-02", opportunityIds: ["PRG-OTHER"] }),
    ];
    const p = emptyPlannerData();
    expect(myOfficialDates(data, p, TODAY)).toEqual({ items: [], total: 0 });
    p.shortlist = [newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" })];
    const r = myOfficialDates(data, p, TODAY, 2);
    expect(r.total).toBe(3);
    expect(r.items.map((i) => i.id)).toEqual(["DL-SOON", "DL-ZONE"]);
    expect(r.items[0]).toMatchObject({ title: "Alpha Data Science", time: "15:00 EET", zoneUnclear: false, days: 10, to: "/calendar?view=agenda&event=DL-SOON" });
    expect(r.items[1]).toMatchObject({ time: "23:59 CEST", zoneUnclear: true });
  });
});

describe("Overview agenda", () => {
  it("splits overdue, today and this week, and continues with what comes after the week", () => {
    const data = makeDataset([{ id: "PRG-A", name: "Alpha Data Science" }]);
    data.deadlines = [makeEvent({ id: "DL-1", localDate: "2026-12-30" }), makeEvent({ id: "DL-2", localDate: "2027-01-15" })];
    const p = emptyPlannerData();
    p.shortlist = [newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha" })];
    p.tasks = [
      newTask({ title: "Late", dueDate: "2026-12-20" }),
      newTask({ title: "Now", dueDate: TODAY }),
      newTask({ title: "After", dueDate: "2027-01-08" }),
      newTask({ title: "Done after", dueDate: "2027-01-09", status: "done" }),
    ];
    const a = overviewAgenda(data, p, TODAY);
    expect(a.overdue.map((i) => i.title)).toEqual(["Late"]);
    expect(a.today.map((i) => i.title)).toEqual(["Now"]);
    expect(a.week.map((i) => i.id)).toEqual(["DL-1"]);
    expect(a.week[0].official).toMatchObject({ obligation: expect.any(String), time: null });
    expect(a.later.map((i) => i.title)).toEqual(["After", "Alpha Data Science"]);
    expect(agendaHeadline(a)).toBe("1 overdue, 2 due this week");
  });

  it("says plainly when nothing falls due, without inventing items", () => {
    const a = overviewAgenda(makeDataset(), emptyPlannerData(), TODAY);
    expect([...a.overdue, ...a.today, ...a.week, ...a.later]).toEqual([]);
    expect(agendaHeadline(a)).toBe("Nothing of yours falls due this week");
  });
});

describe("what still needs preparing", () => {
  it("gives each item the status the visitor recorded as its reason", () => {
    const p = emptyPlannerData();
    p.documents = [
      newDocument({ title: "CV", type: "cv", availability: "available", translation: "not-needed", certification: "not-needed" } as never),
      newDocument({ title: "Transcript", type: "transcript", availability: "requested", translation: "needed" } as never),
      newDocument({ title: "Passport", type: "passport", availability: "available", expiryDate: "2026-01-01" } as never),
    ];
    p.tasks = [newTask({ title: "Undated" }), newTask({ title: "Dated", dueDate: "2027-01-02" }), newTask({ title: "Finished", status: "done" })];
    const ref = newReferee({ name: "Dr Example" });
    p.referees = [ref];
    p.refereeRequests = [newRefereeRequest({ refereeId: ref.id, dueDate: "2026-12-20" }), newRefereeRequest({ refereeId: ref.id, status: "letter-received" } as never)];
    const r = preparationItems(p, TODAY);
    expect(r.documents.map((d) => [d.title, d.reasons])).toEqual([
      ["Passport", ["Expired"]],
      ["Transcript", ["Requested", "Translation needed"]],
    ]);
    expect(r.tasks.map((t) => t.title)).toEqual(["Dated", "Undated"]);
    expect(r.referees).toHaveLength(1);
    expect(r.referees[0]).toMatchObject({ title: "Follow up: Dr Example", overdue: true });
  });
});

describe("short day labels", () => {
  it("uses words for today and tomorrow and a calendar date otherwise", () => {
    expect(shortDayLabel(TODAY, TODAY)).toBe("Today");
    expect(shortDayLabel("2026-12-27", TODAY)).toBe("Tomorrow");
    expect(shortDayLabel("2027-01-05", TODAY)).toBe("Tue 5 Jan");
  });
});
