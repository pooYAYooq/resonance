import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { isAuthenticatedMock, redirectMock, redirectError } = vi.hoisted(() => ({
  isAuthenticatedMock: vi.fn(),
  redirectMock: vi.fn(),
  redirectError: new Error("NEXT_REDIRECT"),
}));

vi.mock("@/lib/auth-server", () => ({
  isAuthenticated: isAuthenticatedMock,
}));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("./_components/HeroSection", () => ({
  HeroSection: () => <section>Hero</section>,
}));
vi.mock("./_components/ShowcaseSection", () => ({
  ShowcaseSection: () => <section>Showcase</section>,
}));
vi.mock("./_components/CapabilitiesSection", () => ({
  CapabilitiesSection: () => <section>Capabilities</section>,
}));
vi.mock("./_components/ClosingCtaSection", () => ({
  ClosingCtaSection: () => <section>Closing CTA</section>,
}));
import Home from "./page";

describe("Home", () => {
  it("redirects an authenticated visitor to /dashboard without rendering Home", async () => {
    isAuthenticatedMock.mockResolvedValue(true);
    redirectMock.mockImplementation(() => {
      throw redirectError;
    });

    await expect(Home()).rejects.toBe(redirectError);

    expect(redirectMock).toHaveBeenCalledWith("/dashboard");
    expect(screen.queryByText("Hero")).toBeNull();
  });

  it("renders the four landing sections for an anonymous visitor", async () => {
    isAuthenticatedMock.mockResolvedValue(false);
    render(await Home());

    expect(screen.getByText("Hero")).toBeInTheDocument();
    expect(screen.getByText("Showcase")).toBeInTheDocument();
    expect(screen.getByText("Capabilities")).toBeInTheDocument();
    expect(screen.getByText("Closing CTA")).toBeInTheDocument();
  });
});
