import { describe, expect, it } from "vitest";
import { safeHref } from "./safeUrl";

describe("safeHref", () => {
  it("allows absolute http(s) links", () => {
    expect(safeHref("https://example.org/a?b=1")).toBe("https://example.org/a?b=1");
    expect(safeHref("http://example.org/")).toBe("http://example.org/");
  });
  it("rejects script, data, relative and malformed values", () => {
    for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x", "/relative", "MAP-001", "", null, undefined]) {
      expect(safeHref(bad as string | null | undefined)).toBeUndefined();
    }
  });
});
