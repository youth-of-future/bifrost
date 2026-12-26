import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RouteErrorBoundary } from "./RouteErrorBoundary";

function Boom({ error }: { error: Error }): never {
  throw error;
}

describe("RouteErrorBoundary (MVP closure)", () => {
  it("shows a reload message instead of a blank screen when a page's code file fails to load", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <RouteErrorBoundary resetKey="/programmes">
        <Boom error={new TypeError("Failed to fetch dynamically imported module: https://example.org/assets/X.js")} />
      </RouteErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded");
    expect(screen.getByText(/planner records are stored in this browser and are not affected/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    spy.mockRestore();
  });

  it("recovers when the route changes", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(
      <RouteErrorBoundary resetKey="/a">
        <Boom error={new Error("render bug")} />
      </RouteErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be displayed");
    rerender(
      <RouteErrorBoundary resetKey="/b">
        <p>Second page</p>
      </RouteErrorBoundary>,
    );
    expect(screen.getByText("Second page")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    spy.mockRestore();
  });
});
