import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { englishSections } from "./englishSections";
import { ClaimBody } from "../components/ClaimBody";

const KU = "Faculty IELTS7 each≥6.5, new TOEFL5 each≥4.5 (old94 each22), CAE185 each176; Egypt MOI not accepted. English test taken by Jan15 scholarship, results may follow. GRE official score mandatory, code0749.";

describe("DOT-05 English sections (AP-07.1)", () => {
  it("files each clause verbatim into its section and keeps variants and scales together", () => {
    const s = englishSections(KU)!;
    expect(s.map((x) => x.key)).toEqual(["tests", "alternatives", "timing", "otherTests"]);
    expect(s[0].items).toEqual(["Faculty IELTS7 each≥6.5, new TOEFL5 each≥4.5 (old94 each22), CAE185 each176"]);
    expect(s[1].items).toEqual(["Egypt MOI not accepted."]);
    // timing wording is quoted, never turned into a results deadline
    expect(s[2].items).toEqual(["English test taken by Jan15 scholarship, results may follow."]);
    expect(s[3].items).toEqual(["GRE official score mandatory, code0749."]);
    // every word of the original survives
    const words = (t: string) => t.replace(/[;,.]/g, " ").split(/\s+/).filter(Boolean);
    expect(words(s.flatMap((x) => x.items).join(" ")).sort()).toEqual(words(KU).sort());
  });

  it("keeps restrictions and unresolved points apart and does not split inside brackets", () => {
    const s = englishSections("Egypt MOI not accepted (EU/official English-speaking countries only), IELTS7.0 TOEFL95 CAE C1; no OSR/MyBest; complete proof by May31, no late docs.")!;
    expect(s.find((x) => x.key === "alternatives")!.items).toEqual(["Egypt MOI not accepted (EU/official English-speaking countries only)"]);
    expect(s.find((x) => x.key === "restrictions")!.items).toEqual(["no OSR/MyBest"]);
    expect(s.find((x) => x.key === "timing")!.items).toEqual(["complete proof by May31, no late docs."]);
  });

  it("leaves a statement that does not split into two sections unchanged", () => {
    expect(englishSections("IELTS 6.5 overall")).toBeNull();
    expect(englishSections("IELTS6.5 each6, TOEFL90")).toBeNull();
  });

  it("renders sections only for DOT-05 English facts, with the original wording one click away", () => {
    const { unmount } = render(<ClaimBody text={`DOT-05: ${KU}`} attribute="language_requirement" />);
    expect(screen.getByText("Accepted tests and scores")).toBeInTheDocument();
    expect(screen.getByText("Other tests and requirements (including GRE)")).toBeInTheDocument();
    expect(screen.getByText("Original wording and evidence")).toBeInTheDocument();
    expect(screen.queryByText(/mandatory test/i)).toBeNull();
    unmount();
    render(<ClaimBody text={`DOT-05: ${KU}`} attribute="tuition_international" />);
    expect(screen.queryByText("Accepted tests and scores")).toBeNull();
  });
});
