import { render, screen } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { GuestNotice, GuestSessionBoundary } from "./GuestNotice";
import { useGuestAccount } from "./guest-session";
const { query, auth } = vi.hoisted(() => ({ query: vi.fn(), auth: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: query, useConvexAuth: auth }));
function GuestProbe() {
  return <p>{useGuestAccount() ? "guest session" : "not guest"}</p>;
}
it("skips the private query while auth resolves and only shows the guest deadline to guests", () => {
  auth.mockReturnValue({ isLoading: true, isAuthenticated: false });
  const view = render(
    <GuestNotice>
      <GuestProbe />
    </GuestNotice>,
  );
  expect(query).toHaveBeenLastCalledWith(expect.anything(), "skip");
  auth.mockReturnValue({ isLoading: false, isAuthenticated: true });
  query.mockReturnValue({ displayName: "Writer" });
  view.rerender(
    <GuestNotice>
      <GuestProbe />
    </GuestNotice>,
  );
  expect(screen.queryByText("Guest account")).toBeNull();
  expect(screen.getByText("not guest")).toBeVisible();
  query.mockReturnValue({ guestExpiresAt: 1800000000000 });
  view.rerender(
    <GuestNotice>
      <GuestProbe />
    </GuestNotice>,
  );
  expect(screen.getByText("guest session")).toBeVisible();
  expect(screen.getByLabelText("Guest account")).toHaveTextContent(
    /automatic cleanup after/i,
  );
  expect(screen.getByRole("time")).toHaveAttribute(
    "datetime",
    new Date(1800000000000).toISOString(),
  );
  query.mockReturnValue(undefined);
  view.rerender(
    <GuestNotice>
      <GuestProbe />
    </GuestNotice>,
  );
  expect(screen.getByText("guest session")).toBeVisible();
  auth.mockReturnValue({ isLoading: false, isAuthenticated: false });
  view.rerender(
    <GuestNotice>
      <GuestProbe />
    </GuestNotice>,
  );
  expect(screen.getByText("not guest")).toBeVisible();
});

it("replaces private content on a confirmed guest revocation, not while loading", () => {
  auth.mockReturnValue({ isLoading: false, isAuthenticated: true });
  query.mockReturnValue({ guestExpiresAt: 1800000000000 });
  const tree = (
    <GuestNotice>
      <GuestSessionBoundary>Private page</GuestSessionBoundary>
    </GuestNotice>
  );
  const { rerender } = render(tree);
  query.mockReturnValue(undefined);
  rerender(
    <GuestNotice>
      <GuestSessionBoundary>Private page</GuestSessionBoundary>
    </GuestNotice>,
  );
  expect(screen.getByText("Private page")).toBeVisible();
  query.mockReturnValue(null);
  rerender(tree);
  expect(
    screen.getByRole("heading", { name: "Your guest session has ended" }),
  ).toBeVisible();
  expect(screen.queryByText("Private page")).toBeNull();
});
