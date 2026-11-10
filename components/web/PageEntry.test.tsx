import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { pathnameState } = vi.hoisted(() => ({
  pathnameState: { current: "/blog" },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameState.current,
}));

import { PageEntry } from "./PageEntry";

describe("PageEntry", () => {
  it.each([
    ["/", "marketing"],
    ["/create", "editor"],
    ["/dashboard", "page"],
  ])("uses %s motion for %s", (pathname, motion) => {
    pathnameState.current = pathname;
    const { container } = render(<PageEntry>Content</PageEntry>);
    expect(container.querySelector("[data-page-entry]"))?.toHaveAttribute(
      "data-entry-motion",
      motion,
    );
  });
  it("keeps the entrance wrapper mounted for in-page updates", () => {
    pathnameState.current = "/blog";
    const { container, rerender } = render(
      <PageEntry>
        <button type="button">Open filters</button>
      </PageEntry>,
    );

    const wrapper = container.querySelector("[data-page-entry]");
    expect(wrapper).toHaveClass("page-entry");
    expect(wrapper).not.toHaveAttribute("inert");
    expect(wrapper).not.toHaveAttribute("hidden");

    rerender(
      <PageEntry>
        <button type="button">Open filters</button>
      </PageEntry>,
    );

    expect(container.querySelector("[data-page-entry]")).toBe(wrapper);
    expect(screen.getByRole("button", { name: "Open filters" })).toBeVisible();
  });

  it("replaces the wrapper once when the route pathname changes", () => {
    pathnameState.current = "/blog";
    const view = () => (
      <PageEntry className="flex flex-1 flex-col">
        <p>Page content</p>
      </PageEntry>
    );
    const { container, rerender } = render(view());
    const firstWrapper = container.querySelector("[data-page-entry]");

    pathnameState.current = "/blog/hello";
    rerender(view());

    const nextWrapper = container.querySelector("[data-page-entry]");
    expect(nextWrapper).not.toBe(firstWrapper);
    expect(nextWrapper).toHaveClass("page-entry", "flex", "flex-1", "flex-col");
    expect(screen.getByText("Page content")).toBeInTheDocument();
  });

  it("does not reuse the entrance wrapper for search or hash updates", () => {
    pathnameState.current = "/blog";
    const { container, rerender } = render(
      <PageEntry>
        <p>Latest posts</p>
      </PageEntry>,
    );
    const wrapper = container.querySelector("[data-page-entry]");

    // usePathname excludes search and hash, so filtering stays in place.
    rerender(
      <PageEntry>
        <p>Search results</p>
      </PageEntry>,
    );

    expect(container.querySelector("[data-page-entry]")).toBe(wrapper);
  });
});
