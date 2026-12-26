import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClaimBody } from "./ClaimBody";

const LIST =
  "Applicants submit a motivation letter of up to two pages; two academic references sent by the referees directly; a transcript with a grading scale; an English certificate unless exempt under the published rules; a CV in any format.";

describe("ClaimBody (AP-07/08)", () => {
  it("lays out a long semicolon statement as items and keeps the exact original one click away", async () => {
    render(<ClaimBody text={LIST} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    const summary = screen.getByText("Original wording");
    await userEvent.click(summary);
    expect(summary.closest("details")).toHaveAttribute("open");
    expect(screen.getByText(LIST)).toBeInTheDocument();
  });
  it("keeps short statements as plain text with no expander", () => {
    render(<ClaimBody text="Tuition is waived for scholarship holders." />);
    expect(screen.getByText("Tuition is waived for scholarship holders.")).toBeInTheDocument();
    expect(screen.queryByText("Original wording")).not.toBeInTheDocument();
  });
  it("moves a research-batch prefix out of the statement without changing the rest", () => {
    render(<ClaimBody text="DOT-04: Tuition is waived for scholarship holders." />);
    expect(screen.getByText("Tuition is waived for scholarship holders.")).toBeInTheDocument();
    expect(screen.queryByText(/DOT-04/)).not.toBeInTheDocument();
  });
});
