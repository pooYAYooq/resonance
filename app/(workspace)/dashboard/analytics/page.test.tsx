import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("./_components/AnalyticsSummary", () => ({
  AnalyticsSummary: () => <h2>Analytics</h2>,
}));

import AnalyticsRoute from "./page";

describe("Dashboard analytics route", () => {
  it("renders the analytics summary boundary", () => {
    render(<AnalyticsRoute />);

    expect(
      screen.getByRole("heading", { name: "Analytics" }),
    ).toBeInTheDocument();
  });

  it("wraps the summary in the workspace page shell", () => {
    render(<AnalyticsRoute />);

    const shell = screen
      .getByRole("heading", { name: "Analytics" })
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
