import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/server", () => ({
  connection: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_components/DashboardOverview", () => ({
  DashboardOverview: ({ featuredPostIds }: { featuredPostIds: string[] }) => (
    <div>
      <h2>Overview</h2>
      {featuredPostIds.map((id) => (
        <p key={id}>{id}</p>
      ))}
    </div>
  ),
}));

import DashboardOverviewRoute from "./page";

describe("Dashboard overview route", () => {
  it("renders the Overview section instead of redirecting to Drafts", async () => {
    render(await DashboardOverviewRoute());

    expect(
      screen.getByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Drafts")).not.toBeInTheDocument();
  });

  afterEach(() => vi.unstubAllEnvs());

  it("passes configured post IDs to the overview, including older config entries", async () => {
    vi.stubEnv(
      "DASHBOARD_FEATURED_ARTICLES",
      '["post-one",{"postId":"post-two","note":"An old note."}]',
    );
    render(await DashboardOverviewRoute());
    expect(screen.getByText("post-one")).toBeInTheDocument();
    expect(screen.getByText("post-two")).toBeInTheDocument();
  });
});
