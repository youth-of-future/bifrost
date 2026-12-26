import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DocumentRequirements } from "./DocumentRequirements";

describe("DocumentRequirements (AP-07.1)", () => {
  it("groups documents by state, keeps unknown distinct from optional and not required, and shows unknown statuses as recorded", () => {
    const { container } = render(
      <DocumentRequirements
        docs={[
          { type: "Passport", status: "Required" },
          { type: "Motivation letter / statement of purpose", status: "Conditional" },
          { type: "Video / portfolio", status: "Unknown" },
          { type: "Research proposal", status: "Unknown" },
          { type: "CV", status: "Recommended" },
        ]}
      />,
    );
    const group = (status: string) => container.querySelector(`[data-status="${status}"]`) as HTMLElement;
    expect(within(group("Required")).getByText("Passport")).toBeInTheDocument();
    expect(within(group("Conditional")).getByText("Motivation letter / statement of purpose")).toBeInTheDocument();
    const unknown = group("Unknown");
    expect(within(unknown).getByText(/Not established/)).toBeInTheDocument();
    expect(within(unknown).getByText(/not the same as optional or not required/)).toBeInTheDocument();
    expect(within(unknown).getAllByRole("listitem")).toHaveLength(2);
    expect(container.querySelector('[data-status="Optional"]')).toBeNull();
    expect(container.querySelector('[data-status="Not required"]')).toBeNull();
    expect(within(group("Recommended")).getByText("CV")).toBeInTheDocument();
    expect(screen.getAllByText(/\(\d\)/)).toHaveLength(4);
  });
});
