import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
import { PublicNavigationFocus } from "./PublicNavigationFocus";

describe("public navigation focus", () => {
  it("focuses the heading on a pathname change, not on initial render or same-page updates", () => {
    pathname = "/";
    const view = (heading: string) => (
      <>
        <PublicNavigationFocus />
        <main>
          <h1>{heading}</h1>
        </main>
        <button>Action</button>
      </>
    );
    const { rerender } = render(view("Home"));
    expect(screen.getByRole("heading")).not.toHaveFocus();
    pathname = "/blog";
    rerender(view("Blog"));
    expect(screen.getByRole("heading", { name: "Blog" })).toHaveFocus();
    const button = screen.getByRole("button");
    button.focus();
    rerender(view("Blog"));
    expect(button).toHaveFocus();
  });

  it.each([false, true])(
    "never moves focus when a delayed heading appears (interaction: %s)",
    async (interacted) => {
      pathname = "/blog";
      const view = (heading: boolean) => (
        <>
          <PublicNavigationFocus />
          <main>{heading && <h1>Post title</h1>}</main>
          <input aria-label="Search" />
        </>
      );
      const { rerender } = render(view(true));
      pathname = "/blog/post1";
      rerender(view(false));
      const main = screen.getByRole("main");
      expect(main).toHaveFocus();
      const search = screen.getByRole("textbox", { name: "Search" });
      if (interacted) {
        fireEvent.pointerDown(search);
        search.focus();
      }
      rerender(view(true));
      await waitFor(() => expect(interacted ? search : main).toHaveFocus());
      expect(
        screen.getByRole("heading", { name: "Post title" }),
      ).not.toHaveFocus();
    },
  );

  it("leaves fragment navigation to the destination", () => {
    pathname = "/";
    const view = () => (
      <>
        <PublicNavigationFocus />
        <main>
          <h1>Page</h1>
        </main>
        <button>Action</button>
      </>
    );
    const { rerender } = render(view());
    const button = screen.getByRole("button");
    button.focus();
    window.history.replaceState(null, "", "/#section");
    pathname = "/blog";
    rerender(view());
    expect(button).toHaveFocus();
    window.history.replaceState(null, "", "/");
  });

  it("focuses the selected comment on entry", () => {
    pathname = "/blog/post1/comments/comment1";
    render(
      <>
        <PublicNavigationFocus />
        <main>
          <h1>Post</h1>
          <article id="comment-comment1" tabIndex={-1}>
            Selected comment
          </article>
        </main>
      </>,
    );
    expect(screen.getByRole("article")).toHaveFocus();
  });

  it("focuses the recovery heading when a selected comment is unavailable", () => {
    pathname = "/blog/post1/comments/comment1";
    render(
      <>
        <PublicNavigationFocus />
        <main>
          <h1>Post</h1>
          <h2 data-destination-heading>Comment unavailable</h2>
        </main>
      </>,
    );
    expect(
      screen.getByRole("heading", { name: "Comment unavailable" }),
    ).toHaveFocus();
  });

  it("does not focus a selected comment that arrives after entry", async () => {
    pathname = "/blog";
    const view = (showComment: boolean) => (
      <>
        <PublicNavigationFocus />
        <main>
          {showComment && (
            <article id="comment-comment1" tabIndex={-1}>
              Selected comment
            </article>
          )}
        </main>
      </>
    );
    const { rerender } = render(view(false));
    pathname = "/blog/post1/comments/comment1";
    rerender(view(false));
    const main = screen.getByRole("main");
    expect(main).toHaveFocus();
    rerender(view(true));
    await waitFor(() => expect(main).toHaveFocus());
    expect(screen.getByRole("article")).not.toHaveFocus();
  });

  it("waits for an exiting menu before focusing the destination", async () => {
    pathname = "/";
    const menu = document.createElement("div");
    menu.setAttribute("data-navigation-menu", "");
    document.body.append(menu);
    const view = (heading: string) => (
      <>
        <PublicNavigationFocus />
        <main>
          <h1>{heading}</h1>
        </main>
      </>
    );
    const { rerender } = render(view("Home"));
    pathname = "/blog";
    rerender(view("Blog"));
    const heading = screen.getByRole("heading", { name: "Blog" });
    expect(heading).not.toHaveFocus();
    menu.remove();
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("does not focus after interaction while a menu is exiting", async () => {
    pathname = "/";
    const menu = document.createElement("div");
    menu.setAttribute("data-navigation-menu", "");
    document.body.append(menu);
    const view = (heading: string) => (
      <>
        <PublicNavigationFocus />
        <main>
          <h1>{heading}</h1>
        </main>
        <button>Action</button>
      </>
    );
    const { rerender } = render(view("Home"));
    pathname = "/blog";
    rerender(view("Blog"));
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button);
    button.focus();
    menu.remove();
    await waitFor(() => expect(button).toHaveFocus());
  });
});
