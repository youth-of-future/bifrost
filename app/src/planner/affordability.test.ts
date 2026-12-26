import { describe, expect, it } from "vitest";
import { computeScenario, emptyScenario } from "./affordability";
import type { ScenarioInput } from "./affordability";
import { scaleDecimal } from "./money";

const v = (value: string, basis: "verified" | "assumption" | "estimate" = "verified") => ({ value, basis });

function full(): ScenarioInput {
  return {
    ...emptyScenario("Test", "EUR"),
    tuition: v("8000"),
    tuitionPer: "year",
    studyMonths: v("24"),
    livingMonthly: v("950.50", "estimate"),
    applicationFees: v("75"),
    extras: v("1200", "assumption"),
    waiverKind: "percent",
    waiver: v("50"),
    stipendMonthly: v("1000"),
    stipendMonths: v("20"),
    oneTimeAward: v("1500"),
    awardStatus: "potential",
  };
}

describe("decimal scaling", () => {
  it("scales by an integer ratio with one rounding step", () => {
    expect(scaleDecimal("8000", 18, 12)).toBe("12000.00");
    expect(scaleDecimal("1000", 10, 12)).toBe("833.33");
    expect(scaleDecimal("0.1", 3, 1)).toBe("0.30");
  });
});

describe("affordability scenario", () => {
  it("computes costs, funding and the remaining gap exactly, with the stipend duration separate from study duration", () => {
    const r = computeScenario(full());
    expect(r.errors).toEqual([]);
    expect(r.costs.map((c) => c.amount)).toEqual(["16000.00", "22812.00", "75", "1200"]);
    expect(r.costTotal).toBe("40087.00");
    expect(r.funding.map((f) => f.amount)).toEqual(["8000.00", "20000.00", "1500"]);
    expect(r.fundingTotal).toBe("29500.00");
    expect(r.gap).toBe("10587.00");
    expect(r.funding[1].note).toBe("paid for 20 of 24 study months");
    expect(r.assumptions).toEqual(["Monthly living costs (estimate)", "Other one-time costs (my assumption)"]);
    // a potential award must not look awarded: the gap without it is reported alongside
    expect(r.withoutAward).toBe("40087.00");
  });

  it("never treats unknown as zero: no complete gap while any input is unknown, only a labelled known-items figure", () => {
    const s = full();
    s.livingMonthly = { value: null, basis: "unknown" };
    const r = computeScenario(s);
    expect(r.gap).toBeNull();
    expect(r.costTotal).toBeNull();
    expect(r.unknowns).toContain("Monthly living costs");
    expect(r.knownGap).toBe("-12225.00"); // known costs 17275 - funding 29500: incomplete, labelled as such in the UI
  });

  it("self-funded scenarios count no award at all", () => {
    const s = { ...full(), awardStatus: "self-funded" as const };
    const r = computeScenario(s);
    expect(r.funding).toEqual([]);
    expect(r.gap).toBe(r.costTotal);
    expect(r.withoutAward).toBeNull();
  });

  it("caps a fixed waiver at the tuition total and validates inputs", () => {
    const s = { ...full(), waiverKind: "amount" as const, waiver: v("99999") };
    expect(computeScenario(s).funding[0]).toMatchObject({ amount: "16000.00", note: "capped at the tuition total" });
    expect(computeScenario({ ...full(), waiver: v("150") }).errors).toContain("Waiver percentage must be between 0 and 100.");
    expect(computeScenario({ ...full(), currency: "euro" }).errors[0]).toMatch(/three-letter/);
    expect(computeScenario({ ...full(), studyMonths: v("1.5") }).errors[0]).toMatch(/whole months/);
    expect(computeScenario({ ...full(), extras: v("-5") }).errors[0]).toMatch(/cannot be negative/);
  });

  it("labels a verified per-year tuition multiplied by an assumed duration as an assumption, not verified", () => {
    const s = { ...full(), studyMonths: v("24", "assumption") };
    expect(computeScenario(s).costs[0].basis).toBe("assumption");
  });
});
