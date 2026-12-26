import { describe, expect, it } from "vitest";
import { routeMeta } from "./navigation";

describe("routeMeta (AP-07.1 country routes)", () => {
  it("gives a valid country page a breadcrumb under Discover > Countries and a titled page", () => {
    const m = routeMeta("/countries/Germany")!;
    expect(m.group).toBe("Discover");
    expect(m.parent?.label).toBe("Countries");
    expect(m.item.label).toBe("Germany");
    expect(m.item.title).toBe("Germany · Country profile");
  });
  it("decodes encoded names and keeps the comparison route on the Countries page", () => {
    expect(routeMeta("/countries/United%20Kingdom")!.item.label).toBe("United Kingdom");
    expect(routeMeta("/countries")!.item.label).toBe("Countries");
  });
  it("still returns null for unknown sections", () => {
    expect(routeMeta("/nowhere")).toBeNull();
  });
});
