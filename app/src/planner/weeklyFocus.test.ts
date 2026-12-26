import { describe, expect, it } from "vitest";
import { addDaysIso, weeklyFocus } from "./weeklyFocus";
import { emptyPlannerData } from "./types";
import { newEnglishEvidence, newShortlistEntry, newTask } from "./records";
import { makeDataset, makeEvent } from "../tests/fixtures";

const TODAY = "2026-12-26";

describe("This week (weekly focus)", () => {
  it("covers today and the six days after it, across month and year ends", () => {
    expect(addDaysIso(TODAY, 6)).toBe("2027-01-01");
    expect(addDaysIso("2028-02-27", 2)).toBe("2028-02-29");
  });

  it("lists overdue items first, then this week's items by date, and leaves later or undated items out", () => {
    const data = makeDataset([{ id: "PRG-A", name: "Alpha Data Science" }]);
    data.deadlines = [
      makeEvent({ id: "DL-1", localDate: "2026-12-30", opportunityIds: ["PRG-A"] }),
      makeEvent({ id: "DL-2", localDate: "2027-01-02", opportunityIds: ["PRG-A"] }),
      makeEvent({ id: "DL-3", localDate: "2026-12-28", opportunityIds: ["PRG-OTHER"] }),
    ];
    const p = emptyPlannerData();
    p.shortlist = [newShortlistEntry({ opportunityId: "PRG-A", kind: "programme", labelSnapshot: "Alpha Data Science" })];
    p.tasks = [
      newTask({ title: "Late task", dueDate: "2026-12-20" }),
      newTask({ title: "Today task", dueDate: TODAY }),
      newTask({ title: "Done task", dueDate: TODAY, status: "done" }),
      newTask({ title: "Next week", dueDate: "2027-01-05" }),
      newTask({ title: "No date" }),
    ];
    p.englishEvidence = [newEnglishEvidence({ kind: "test-booked", testDate: "2026-12-01", testType: "IELTS" } as never)];
    const w = weeklyFocus(data, p, TODAY);
    expect(w.items.map((i) => i.title)).toEqual(["Late task", "Today task", "Alpha Data Science"]);
    expect(w.items[0]).toMatchObject({ overdue: true, label: "Task" });
    expect(w.items[2]).toMatchObject({ kind: "official", date: "2026-12-30", to: "/calendar?view=agenda&event=DL-1" });
    expect(w.overdue).toBe(1);
    expect(w.dueThisWeek).toBe(2);
  });

  it("is empty for a planner with nothing dated", () => {
    const w = weeklyFocus(makeDataset(), emptyPlannerData(), TODAY);
    expect(w.items).toEqual([]);
    expect(w).toMatchObject({ from: TODAY, to: "2027-01-01", overdue: 0, dueThisWeek: 0 });
  });
});
