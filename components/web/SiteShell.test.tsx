import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/blog" }));
vi.mock("./Navbar", () => ({ Navbar: () => <nav>Navbar</nav> }));
vi.mock("./Footer", () => ({
  Footer: ({ variant }: { variant: string }) => (
    <footer>{variant} footer</footer>
  ),
}));

import PublicLayout from "@/app/(public)/layout";
import MarketingLayout from "@/app/(public)/(marketing)/layout";
import SiteLayout from "@/app/(public)/(site)/layout";

describe("public layouts", () => {
  it("retains the Navbar when changing from Home to Blog and selects each footer", () => {
    const { rerender, container } = render(
      <PublicLayout>
        <MarketingLayout>Home</MarketingLayout>
      </PublicLayout>,
    );
    const navbar = screen.getByText("Navbar");
    expect(screen.getByText("marketing footer")).toBeInTheDocument();
    const notice = screen.getByText(/fictional sample content/i);
    expect(notice).toBeInTheDocument();
    rerender(
      <PublicLayout>
        <SiteLayout>Blog</SiteLayout>
      </PublicLayout>,
    );
    expect(screen.getByText("Navbar")).toBe(navbar);
    expect(screen.getByText(/fictional sample content/i)).toBe(notice);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(screen.getByText("compact footer")).toBeInTheDocument();
    const entry = container.querySelector("[data-page-entry]");
    expect(entry?.closest("main")).not.toBeNull();
    expect(entry?.contains(navbar)).toBe(false);
  });
});
