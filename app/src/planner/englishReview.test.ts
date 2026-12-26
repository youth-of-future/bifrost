import { describe, expect, it } from "vitest";
import { makeCatalogue13 } from "../tests/fixtures";
import { newEnglishEvidence } from "./records";
import { englishReview } from "./englishReview";
import type { Programme } from "../types/explorer";

const ds = makeCatalogue13();
const A = ds.programmes.find((p) => p.id === "PRG-A")!; // IELTS Academic 6.5 (writing 6.0) or an MOI route with conditions
const TODAY = "2026-12-25";
const scores = (overall: string, writing = "7.0") => ({ overall, listening: "7.0", reading: "7.0", writing, speaking: "7.0" });

describe("private English review (structured requirements and the user's own records only)", () => {
  it("says insufficient information when the programme has no structured requirement, whatever the user holds", () => {
    const textOnly: Programme = { ...A, english: { ...A.english!, tests: [], alternatives: [] } };
    const ielts = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: scores("8.0") });
    const r = englishReview(textOnly, [ielts], TODAY);
    expect(r.outcome).toBe("insufficient-information");
  });

  it("says insufficient information when nothing is recorded", () => {
    expect(englishReview(A, [], TODAY).outcome).toBe("insufficient-information");
  });

  it("appears sufficient only for an exact test match meeting overall and component minimums, and lists what to check", () => {
    const ok = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: scores("7.0") });
    const r = englishReview(A, [ok], TODAY);
    expect(r.outcome).toBe("appears-sufficient");
    expect(r.checks.join(" ")).toContain("within 2 years");
  });

  it("asks for additional evidence when a component is below the stated minimum or the certificate has expired", () => {
    const lowWriting = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: scores("7.0", "5.5") });
    expect(englishReview(A, [lowWriting], TODAY).outcome).toBe("additional-evidence");
    const expired = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: scores("7.5"), validUntil: "2026-01-01" });
    expect(englishReview(A, [expired], TODAY).outcome).toBe("additional-evidence");
  });

  it("never treats an English-medium degree or MOI certificate as an automatic exemption: it needs individual review", () => {
    const moi = newEnglishEvidence({ kind: "moi-certificate", title: "MOI letter" });
    const r = englishReview(A, [moi], TODAY);
    expect(r.outcome).toBe("individual-review");
    expect(r.reasons[0]).toMatch(/never an automatic exemption/);
    expect(r.checks[0]).toContain("Degree taught entirely in English");
  });

  it("asks for additional evidence when English-medium evidence exists but no such route is captured", () => {
    const noRoute: Programme = { ...A, english: { ...A.english!, alternatives: [] } };
    const degree = newEnglishEvidence({ kind: "english-medium-degree", title: "BSc taught in English" });
    expect(englishReview(noRoute, [degree], TODAY).outcome).toBe("additional-evidence");
  });

  it("routes a same-family result to individual review when the source names a different or unspecified variant", () => {
    const variant: Programme = { ...A, english: { ...A.english!, tests: [{ ...A.english!.tests[0], exam: "IELTS (variant not stated)", components: null }], alternatives: [] } };
    const ok = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: scores("7.0") });
    expect(englishReview(variant, [ok], TODAY).outcome).toBe("individual-review");
  });

  it("does not compare a test record that has no overall score", () => {
    const noScore = newEnglishEvidence({ kind: "test-completed", title: "IELTS", testType: "IELTS Academic", scores: null });
    const noRoute: Programme = { ...A, english: { ...A.english!, alternatives: [] } };
    const r = englishReview(noRoute, [noScore], TODAY);
    expect(r.outcome).toBe("insufficient-information");
    expect(r.reasons.join(" ")).toMatch(/no overall score/);
  });
});
