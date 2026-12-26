import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FactList } from "../FactList";
import { KeyFactsStrip } from "./ProfileShell";
import type { Fact } from "../../types/explorer";

const fact = (i: number, over: Partial<Fact> = {}): Fact => ({
  tier: "current-official",
  status: "verified",
  class: "confirmed",
  verifiedOn: "2026-12-01",
  sourceUrl: "https://example.org/a",
  claimId: `CLM-F${i}`,
  attribute: "living_costs",
  text: `Synthetic statement ${i}.`,
  intake: null,
  appliesTo: null,
  amount: null,
  currency: null,
  unit: null,
  previousCycle: false,
  conflicting: false,
  ...over,
});

describe("FactList foldAfter (AP-09.1D)", () => {
  it("folds a long list after the first statements and says how many the disclosure holds", () => {
    const { container } = render(<FactList facts={[1, 2, 3, 4, 5, 6].map((i) => fact(i))} context="Synthetic" foldAfter={2} />);
    const more = container.querySelector("details.ap-facts__more")!;
    expect(more).toBeInTheDocument();
    expect(within(more as HTMLElement).getByText("Show 4 more statements (all 6)")).toBeInTheDocument();
    expect(more.contains(screen.getByText("Synthetic statement 1."))).toBe(false);
    expect(more.contains(screen.getByText("Synthetic statement 5."))).toBe(true);
  });
  it("never folds a conflicting statement away", () => {
    const facts = [1, 2, 3, 4, 5, 6].map((i) => fact(i, { conflicting: i === 5 }));
    const { container } = render(<FactList facts={facts} context="Synthetic" foldAfter={2} />);
    const more = container.querySelector("details.ap-facts__more")!;
    expect(more.contains(screen.getByText("Synthetic statement 5."))).toBe(false);
    expect(within(more as HTMLElement).getByText("Show 3 more statements (all 6)")).toBeInTheDocument();
  });
  it("shows short lists in full", () => {
    const { container } = render(<FactList facts={[1, 2, 3, 4].map((i) => fact(i))} context="Synthetic" foldAfter={2} />);
    expect(container.querySelector("details")).toBeNull();
  });
});

describe("KeyFactsStrip", () => {
  it("links each label to its section on the same route and keeps warnings visible", () => {
    render(
      <MemoryRouter initialEntries={["/programmes/PRG-A?tab=funding"]}>
        <KeyFactsStrip
          facts={[
            { key: "deadline", label: "Next deadline", value: "15 Jan 2027", detail: ["No closing time published"], tone: "caution", section: "dates", warn: ["Official sources conflict"] },
            { key: "english", label: "English", value: "Not captured", detail: [], tone: "unknown", section: "english" },
          ]}
        />
      </MemoryRouter>,
    );
    const strip = screen.getByRole("region", { name: "Key facts" });
    // the old ?tab= value is dropped once the visitor moves within the page
    expect(within(strip).getByRole("link", { name: "Next deadline" })).toHaveAttribute("href", "/programmes/PRG-A#dates");
    expect(within(strip).getByText("Official sources conflict")).toBeInTheDocument();
    expect(within(strip).getByText("Not captured")).toBeInTheDocument();
  });
});
