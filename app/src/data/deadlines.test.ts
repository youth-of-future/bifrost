import { describe, expect, it } from "vitest";
import {
  buildContextIndex,
  buildIcs,
  deadlineCategory,
  deadlineFacets,
  eventKindLabel,
  eventCategory,
  DEADLINE_CATEGORY_LABEL,
  localLabel,
  monthGrid,
  monthLabel,
  publishedLabel,
  relativeDays,
  shiftMonth,
  timeStatus,
  zoneNoteSentence,
  zoneQualification,
} from "./deadlines";
import { applyFilters, facetCounts } from "./filtering";
import { makeCatalogue, makeEvent } from "../tests/fixtures";

const data = makeCatalogue();
const ev = (id: string) => data.deadlines!.find((e) => e.id === id)!;

describe("deadline categories", () => {
  it("maps only existing kinds and never re-classifies from free text", () => {
    expect(deadlineCategory("application")).toBe("application");
    expect(deadlineCategory("application-window")).toBe("application");
    expect(deadlineCategory("scholarship")).toBe("scholarship");
    expect(deadlineCategory("documents")).toBe("documents");
    expect(deadlineCategory("references")).toBe("references");
    expect(deadlineCategory("nomination")).toBe("nomination");
    for (const k of ["results", "opening", "preparation-target", "some-future-kind"]) expect(deadlineCategory(k)).toBe("other");
    // AP-09 (DOT-06 categories): acceptance, entrance exams, English results and post-admission steps are their own categories
    expect(deadlineCategory("acceptance")).toBe("acceptance");
    expect(deadlineCategory("exam")).toBe("exam");
    expect(deadlineCategory("exam-registration")).toBe("registration");
    expect(deadlineCategory("english-results")).toBe("english");
    expect(deadlineCategory("post-admission")).toBe("post-admission");
    // an exam registration recorded as an application deadline stays an application deadline
    expect(deadlineCategory(makeEvent({ kind: "application", description: "Entrance-exam registration" }).kind)).toBe("application");
  });
});

describe("month grid", () => {
  it("starts on Monday and spans six weeks, across the year boundary", () => {
    const g = monthGrid("2027-01"); // 1 Jan 2027 is a Friday
    expect(g).toHaveLength(42);
    expect(g[0]).toBe("2026-12-28");
    expect(g[4]).toBe("2027-01-01");
    expect(g[41]).toBe("2027-02-07");
  });

  it("navigates months across year boundaries", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-03", 12)).toBe("2028-03");
    expect(monthLabel("2026-12")).toBe("December 2026");
  });

  it("handles a leap-year February", () => {
    expect(monthGrid("2028-02")).toContain("2028-02-29");
  });
});

describe("time display", () => {
  it("keeps date-only deadlines without a time", () => {
    const e = ev("DL-a1");
    expect(timeStatus(e)).toBe("date-only");
    expect(publishedLabel(e)).toBe("15 Jan 2027 · no closing time published");
    expect(localLabel(e, "Europe/Copenhagen")).toBeNull();
  });

  it("shows the local time from the UTC instant", () => {
    const e = ev("DL-s1");
    expect(timeStatus(e)).toBe("converted");
    expect(publishedLabel(e)).toBe("15 Jan 2027, 23:59 CET");
    expect(localLabel(e, "Europe/Copenhagen")).toBe("15 Jan 2027, 23:59 (Europe/Copenhagen)");
    expect(localLabel(e, "UTC")).toBe("15 Jan 2027, 22:59 (UTC)");
    expect(localLabel(e, "America/New_York")).toBe("15 Jan 2027, 17:59 (America/New York)");
  });

  it("does not convert an unrecognised zone", () => {
    const e = ev("DL-et");
    expect(timeStatus(e)).toBe("unrecognised-zone");
    expect(localLabel(e, "UTC")).toBeNull();
  });

  it("surfaces qualified zone wording verbatim and converts it as published", () => {
    const e = ev("DL-cest");
    expect(zoneQualification(e)).toBe("as stated; likely page error for CET");
    expect(localLabel(e, "UTC")).toBe("31 Dec 2026, 21:59 (UTC)");
    expect(zoneQualification(ev("DL-x15"))).toBeNull(); // "(as stated)" alone is a quotation, not a doubt
  });

  it("phrases relative days", () => {
    expect(relativeDays(0)).toBe("Today");
    expect(relativeDays(1)).toBe("Tomorrow");
    expect(relativeDays(-3)).toBe("3 days ago");
    expect(relativeDays(null)).toBe("Date unclear");
  });
});

describe("calendar facets", () => {
  const ctx = buildContextIndex(data);
  const facets = deadlineFacets(ctx);

  it("resolves names, countries and linked relationship coverage; unknown ids stay unnamed procedures", () => {
    const s1 = ctx(ev("DL-s1"));
    expect(s1.opportunities.map((o) => o.kind)).toEqual(["scholarship", "programme"]);
    expect(s1.linkedCoverage).toEqual(["full-cost"]);
    const c = ctx(ev("DL-ctx"));
    expect(c.opportunities[0]).toMatchObject({ kind: "context", name: "General procedure (IMM-001)", institution: null });
    expect(c.countries).toEqual([]);
  });

  it("filters by category, country, round, coverage and conflict with faceted counts", () => {
    const ids = (sel: Record<string, string[]>) => applyFilters(data.deadlines!, facets, sel).map((e) => e.id);
    expect(ids({ category: ["documents"] })).toEqual(["DL-c1"]);
    expect(ids({ country: ["Italy"] })).toEqual(["DL-past", "DL-b1", "DL-et"]);
    expect(ids({ round: ["self-funded"] })).toEqual(["DL-x14", "DL-x15"]);
    expect(ids({ coverage: ["full-cost"] })).toEqual(["DL-s1"]);
    expect(ids({ evidence: ["conflict"] })).toEqual(["DL-x14", "DL-x15"]);
    expect(ids({ evidence: ["unconfirmed"], country: ["Italy"] })).toEqual(["DL-b1"]);
    const counts = facetCounts(data.deadlines!, facets, { country: ["Italy"] }, "evidence");
    expect(Object.fromEntries(counts)).toEqual({ confirmed: 2, unconfirmed: 1 });
  });
});

describe("ICS export", () => {
  const ctx = buildContextIndex(data);
  const ics = buildIcs(data.deadlines!, { snapshotDate: data.snapshotDate, context: ctx });
  const lines = ics.split("\r\n");
  const block = (id: string) => {
    const unfolded = ics.replace(/\r\n /g, "");
    const start = unfolded.indexOf(`UID:${id}@`);
    return unfolded.slice(start, unfolded.indexOf("END:VEVENT", start));
  };

  it("is a CRLF calendar with stable UIDs and a deterministic DTSTAMP", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(data.deadlines!.length);
    expect(ics).toContain("UID:DL-s1@application-planner.local");
    expect(ics).toContain("DTSTAMP:20261224T000000Z");
    expect(ics).not.toMatch(/Cairo/); // REL-01: no applicant-specific conversion in exports
    expect(buildIcs(data.deadlines!, { snapshotDate: data.snapshotDate, context: ctx })).toBe(ics);
  });

  it("exports date-only deadlines as all-day events and timed ones at their UTC instant", () => {
    expect(block("DL-a1")).toContain("DTSTART;VALUE=DATE:20270115");
    expect(block("DL-a1")).toContain("DTEND;VALUE=DATE:20270116");
    expect(block("DL-s1")).toContain("DTSTART:20270115T225900Z");
  });

  it("never guesses a time for an unrecognised zone and flags qualified or conflicting events", () => {
    const et = block("DL-et");
    expect(et).toContain("DTSTART;VALUE=DATE:20270201");
    expect(et).toContain("[time zone unclear]");
    expect(et).not.toMatch(/DTSTART:2027/);
    expect(block("DL-x14")).toContain("conflicting sources");
    expect(block("DL-x14")).toContain("STATUS:TENTATIVE");
    expect(block("DL-cest")).toContain("zone as published");
    // AP-05: a qualified zone or an official-source conflict is never exported as a definitive timed event
    expect(block("DL-cest")).toMatch(/DTSTART;VALUE=DATE:/);
    expect(block("DL-cest")).not.toMatch(/DTSTART:2026/);
    expect(block("DL-x14")).toMatch(/DTSTART;VALUE=DATE:/);
    expect(block("DL-b1")).toContain("STATUS:TENTATIVE");
    expect(block("DL-s1")).toContain("STATUS:CONFIRMED");
  });

  it("keeps the source and evidence in the description, escaped, and folds long lines at 75 octets", () => {
    expect(block("DL-s1")).toContain("Source: https://example.org/admissions");
    expect(block("DL-s1")).toMatch(/Evidence: Official source checked\\, verified 1 Dec 2026/);
    const enc = new TextEncoder();
    expect(lines.every((l) => enc.encode(l).length <= 75)).toBe(true);
  });
});

describe("eventKindLabel (AP-07/08)", () => {
  it("uses the reviewed obligation when it is more specific than the kind", () => {
    expect(eventKindLabel(makeEvent({ kind: "application", obligation: "entrance-exam-registration" }))).toBe("Entrance-exam registration deadline");
    expect(eventKindLabel(makeEvent({ kind: "documents", obligation: "english-evidence" }))).toBe("English-language evidence deadline");
  });
  it("keeps the kind label when the obligation is the kind's own", () => {
    expect(eventKindLabel(makeEvent({ kind: "application", obligation: "programme-admission" }))).toBe("Application deadline");
    expect(eventKindLabel(makeEvent({ kind: "scholarship" }))).toBe("Scholarship deadline");
  });
  it("labels the public calendar export the same way", () => {
    const ics = buildIcs([makeEvent({ id: "DL-x", kind: "application", obligation: "entrance-exam-registration" })], { snapshotDate: data.snapshotDate, context: buildContextIndex(data) });
    expect(ics).toMatch(/SUMMARY:Entrance-exam registration deadline/);
    expect(ics).toMatch(/CATEGORIES:Entrance-exam registration/); // AP-09: ICS events carry their calendar category
  });
});

describe("eventCategory (AP-07.1)", () => {
  it("never presents an entrance-exam registration as a programme application", () => {
    const reg = makeEvent({ id: "DL-reg", kind: "application", obligation: "entrance-exam-registration", localDate: "2026-12-31" });
    const app = makeEvent({ id: "DL-app", kind: "application", obligation: "programme-admission", localDate: "2027-05-15" });
    expect(eventCategory(reg)).toBe("registration");
    expect(DEADLINE_CATEGORY_LABEL[eventCategory(reg)]).toBe("Entrance-exam registration");
    expect(eventCategory(app)).toBe("application");
  });
  it("files English evidence under English test results and falls back to the kind without an obligation", () => {
    // AP-09: English-evidence deadlines moved from "Supporting documents" to their own "English test results" category
    expect(eventCategory(makeEvent({ kind: "scholarship", obligation: "english-evidence" }))).toBe("english");
    expect(eventCategory(makeEvent({ kind: "references", obligation: undefined }))).toBe("references");
  });
  it("filters the calendar by the obligation-based category", () => {
    const reg = makeEvent({ id: "DL-reg", kind: "application", obligation: "entrance-exam-registration" });
    const cat = deadlineFacets(buildContextIndex(data)).find((f) => f.key === "category")!;
    expect(cat.values(reg)).toEqual(["registration"]);
  });
});

describe("ambiguous time zones (AP-09.1D)", () => {
  // A summer-dated deadline labelled "CET": the generator withholds the conversion and says why.
  const withheld = makeEvent({
    id: "DL-cet-summer",
    localDate: "2027-04-01",
    localTime: "23:59",
    timeZone: "CET",
    dateOnly: false,
    utc: null,
    cairo: null,
    cairoNote: "CET is a winter label but 2027-04-01 falls in Central European summer time; the intended instant is unclear, so no conversion is derived",
    zoneNote: "CET is a winter label but 2027-04-01 falls in Central European summer time; the intended instant is unclear, so no conversion is derived",
  });

  it("classifies a withheld conversion apart from an unrecognised zone and never invents a local time", () => {
    expect(timeStatus(withheld)).toBe("ambiguous-zone");
    expect(timeStatus({ ...withheld, zoneNote: null })).toBe("unrecognised-zone");
    expect(localLabel(withheld, "Europe/Copenhagen")).toBeNull();
    expect(zoneNoteSentence(withheld)).toMatch(/^CET is a winter label .* no conversion is derived\.$/);
    expect(zoneNoteSentence(makeEvent())).toBeNull();
  });

  it("exports the published day as an all-day event with the reason in the description", () => {
    const ics = buildIcs([withheld], { snapshotDate: "2026-12-25", context: buildContextIndex(data) }).replace(/\r\n /g, "");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270401");
    expect(ics).not.toMatch(/DTSTART:2027/);
    expect(ics).toContain("time zone ambiguous\\, conversion withheld"); // RFC 5545 escapes commas
    expect(ics).toContain("Why no converted time: CET is a winter label");
  });
});
