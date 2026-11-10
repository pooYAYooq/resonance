import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("./_components/WorkspaceShell", () => ({
  WorkspaceShell: ({ children }: { children: ReactNode }) => (
    <div data-testid="workspace-shell">{children}</div>
  ),
}));

import WorkspaceLayout from "./layout";

describe("WorkspaceLayout", () => {
  it("wraps workspace pages in a flex page-entry inside the shell", () => {
    const { container } = render(
      <WorkspaceLayout>
        <p>Dashboard content</p>
      </WorkspaceLayout>,
    );
    const entry = container.querySelector("[data-page-entry]");

    expect(entry).toHaveClass("page-entry", "flex", "flex-1", "flex-col");
    expect(entry?.parentElement).toHaveAttribute(
      "data-testid",
      "workspace-shell",
    );
    expect(screen.getByText("Dashboard content")).toBeInTheDocument();
  });
});
