import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HeroSection } from "./HeroSection";
import { CapabilitiesSection } from "./CapabilitiesSection";

vi.mock("@/components/web/AuthCTA", () => ({
  AuthCTA: ({ label, href }: { label?: string; href?: string }) => (
    <a href={href ?? "/auth/login"}>{label}</a>
  ),
}));

describe("landing hero", () => {
  it("uses concise positioning without an ambiguous public-reading note", () => {
    render(<HeroSection />);
    expect(
      screen.getByText(
        "A publishing platform for writing that deserves more than a timeline.",
        { exact: true },
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("A publishing platform for thoughtful writing"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Public reading, no account needed."),
    ).not.toBeInTheDocument();
  });

  it("offers writing and public reading paths", () => {
    render(<HeroSection />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Write something that stays with people.",
    );
    expect(screen.getByRole("link", { name: "Read the Blog" })).toHaveAttribute(
      "href",
      "/blog",
    );
    expect(screen.getByRole("link", { name: "Start writing" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });
});

it("presents the four core product capabilities", () => {
  render(<CapabilitiesSection />);
  for (const title of ["Write", "Publish", "Discuss", "Discover"]) {
    const heading = screen.getByRole("heading", { name: title });
    expect(heading).toBeInTheDocument();
    expect(heading.closest('[data-slot="card"]')).toHaveClass(
      "hover:border-input",
    );
  }
  expect(
    screen.getByRole("heading", {
      name: "From your first draft to your next reader",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Drafts · Review · Edits")).not.toBeInTheDocument();
});
