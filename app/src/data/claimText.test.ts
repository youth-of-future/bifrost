import { describe, expect, it } from "vitest";
import { structureClaim } from "./claimText";

describe("structureClaim (presentation only; words never change)", () => {
  it("moves a research-batch prefix to provenance and keeps its qualifier verbatim", () => {
    const s = structureClaim("DOT-05 planning figures (original currency, dated estimates): Living costs: rent £470–959; Initial costs: Visa, IHS, deposit and travel");
    expect(s.batch).toBe("DOT-05");
    expect(s.qualifier).toBe("planning figures (original currency, dated estimates)");
    expect(s.form).toBe("labelled");
    expect(s.labelled).toEqual([
      { label: "Living costs", value: "rent £470–959;" },
      { label: "Initial costs", value: "Visa, IHS, deposit and travel" },
    ]);
  });

  it("strips a bare batch prefix and leaves a one-label statement as plain text", () => {
    const s = structureClaim("DOT-05: Fee not established; confirm before application.");
    expect(s).toMatchObject({ batch: "DOT-05", qualifier: null, form: "plain", body: "Fee not established; confirm before application." });
  });

  it("splits labelled segments only when the first label starts the statement", () => {
    expect(structureClaim("Route A: B2 proven at a partner. Route B: a degree from an English-medium programme.").labelled.map((l) => l.label)).toEqual(["Route A", "Route B"]);
    expect(structureClaim("The deadline is 12:00 CET. Note: late files are refused.").form).toBe("plain");
  });

  it("lists long semicolon-separated clauses verbatim, and refuses to split inside quotes", () => {
    const long =
      "Full tuition fee coverage paid each semester directly to the university; a monthly allowance of SEK 12,000 for living expenses throughout the study period; a one-time travel grant of SEK 15,000 for those not already living in Sweden";
    const l = structureClaim(long);
    expect(l.form).toBe("list");
    expect(l.items.join("; ")).toBe(long);
    const quoted = "Two schemes: 'the full scholarship covering tuition; living expenses and travel for all admitted students in the cohort' and 'the partial scholarship covering tuition only for one year'; the ceiling is 50,000 USD; renewal depends on progress";
    expect(structureClaim(quoted).form).toBe("plain");
  });

  it("never alters the text it does not split", () => {
    const t = "Applicants must hold a recognised bachelor's degree.";
    expect(structureClaim(t)).toMatchObject({ form: "plain", body: t, batch: null });
  });
});
