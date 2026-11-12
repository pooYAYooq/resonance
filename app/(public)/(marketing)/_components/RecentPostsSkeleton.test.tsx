import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecentPostsSkeleton } from "./RecentPostsSkeleton";

describe("RecentPostsSkeleton", () => {
  it("exposes a named loading status", () => {
    render(<RecentPostsSkeleton />);
    expect(
      screen.getByRole("status", { name: "Loading recent posts" }),
    ).toBeInTheDocument();
  });
});
