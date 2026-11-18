import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthCTA } from "./AuthCTA";

const auth = vi.hoisted(() => ({ isAuthenticated: false, isLoading: false }));
vi.mock("convex/react", () => ({ useConvexAuth: () => auth }));

describe("AuthCTA", () => {
  it("keeps the login destination by default", () => {
    render(<AuthCTA label="Start writing" />);
    expect(screen.getByRole("link", { name: "Start writing" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
  });

  it("uses the sign-up destination when requested", () => {
    render(<AuthCTA label="Start writing" href="/auth/sign-up" />);
    expect(screen.getByRole("link", { name: "Start writing" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });
});
