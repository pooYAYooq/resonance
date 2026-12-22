import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GuestButton } from "./GuestButton";

const anonymous = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-client", () => ({ authClient: { signIn: { anonymous } } }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("hides guest entry when disabled", () => {
  vi.stubEnv("NEXT_PUBLIC_GUEST_ACCESS", "false");
  render(<GuestButton />);
  expect(screen.queryByRole("button")).toBeNull();
});
it("discloses public posting and recovers when sign-in fails", async () => {
  vi.stubEnv("NEXT_PUBLIC_GUEST_ACCESS", "true");
  anonymous.mockResolvedValueOnce({ error: { status: 403 } });
  render(<GuestButton />);
  expect(screen.getByText(/posts and comments are public/)).toBeVisible();
  const button = screen.getByRole("button", { name: "Continue as guest" });
  expect(button).toHaveAttribute("type", "button");
  fireEvent.click(button);
  expect(button).toBeDisabled();
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(button).toBeEnabled();
  expect(anonymous).toHaveBeenCalledTimes(1);
});
