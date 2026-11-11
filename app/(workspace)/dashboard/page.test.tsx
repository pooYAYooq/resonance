import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("./_components/DashboardOverview", () => ({
  DashboardOverview: () => <h2>Overview</h2>,
}));

import DashboardOverviewRoute from "./page";

describe("Dashboard overview route", () => {
  it("renders the Overview section instead of redirecting to Drafts", () => {
    render(<DashboardOverviewRoute />);

    expect(
      screen.getByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Drafts")).not.toBeInTheDocument();
  });

  it("wraps the overview in the workspace page shell", () => {
    render(<DashboardOverviewRoute />);

    const shell = screen
      .getByRole("heading", { name: "Overview" })
      .closest("div");

    expect(shell).toHaveClass(
      "mx-auto",
      "w-full",
      "max-w-6xl",
      "px-page-gutter",
      "py-page-block",
      "sm:px-page-gutter-md",
      "lg:px-page-gutter-lg",
    );
  });
});
