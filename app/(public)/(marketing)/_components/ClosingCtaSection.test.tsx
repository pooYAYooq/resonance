import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/web/AuthCTA", () => ({
  AuthCTA: ({
    className,
    href,
    label,
  }: {
    className?: string;
    href?: string;
    label?: string;
  }) => (
    <div className={className}>
      <a href={href}>{label}</a>
    </div>
  ),
}));

import { ClosingCtaSection } from "./ClosingCtaSection";

describe("landing closing CTA", () => {
  it("sends new writers to sign-up and centers the auth action", () => {
    render(<ClosingCtaSection />);

    const action = screen.getByRole("link", { name: "Start writing" });
    expect(action).toHaveAttribute("href", "/auth/sign-up");
    expect(action.parentElement).toHaveClass("flex", "justify-center");
  });

  it("keeps the public Blog reading path", () => {
    render(<ClosingCtaSection />);

    expect(
      screen.getByRole("link", { name: "Read the Blog first" }),
    ).toHaveAttribute("href", "/blog");
  });
});
