import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import CommentDestinationError from "./error";
import { PublicNavigationFocus } from "@/components/web/PublicNavigationFocus";

let pathname = "/blog/post1/comments/comment1";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

it("focuses the error heading when available on entry and offers retry", async () => {
  pathname = "/blog/post1/comments/comment1";
  const reset = vi.fn();
  render(
    <>
      <PublicNavigationFocus />
      <main>
        <CommentDestinationError reset={reset} />
      </main>
    </>,
  );
  expect(
    screen.getByRole("heading", { name: "Unable to load this conversation" }),
  ).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalledOnce();
});

it("does not focus an error that appears after navigation", () => {
  pathname = "/blog";
  const view = (showError: boolean) => (
    <>
      <PublicNavigationFocus />
      <main>{showError && <CommentDestinationError reset={vi.fn()} />}</main>
      <button>Action</button>
    </>
  );
  const { rerender } = render(view(false));
  pathname = "/blog/post1/comments/comment1";
  rerender(view(false));
  const button = screen.getByRole("button", { name: "Action" });
  fireEvent.pointerDown(button);
  button.focus();
  rerender(view(true));
  expect(button).toHaveFocus();
});
