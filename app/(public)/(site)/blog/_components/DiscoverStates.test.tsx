import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DiscoverResultsSkeleton } from "./DiscoverStates";

describe("DiscoverResultsSkeleton", () => {
  it("provides a results loading boundary", () => {
    render(<DiscoverResultsSkeleton />);
    expect(screen.getByTestId("discover-results-skeleton")).toBeInTheDocument();
  });

  it("exposes a named loading status", () => {
    render(<DiscoverResultsSkeleton />);
    expect(
      screen.getByRole("status", { name: "Loading posts" }),
    ).toBeInTheDocument();
  });
});
