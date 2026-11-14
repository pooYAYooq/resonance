import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { toast } from "sonner";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CommentDestination } from "./CommentDestination";
import { PublicNavigationFocus } from "./PublicNavigationFocus";
import * as notificationNavigation from "@/lib/notification-navigation";
import { copyText } from "@/lib/clipboard";
const testPathname = "/blog/post1/comments/comment1";
vi.mock("next/navigation", () => ({
  usePathname: () => testPathname,
  useRouter: () => ({ push: vi.fn() }),
}));
const { query, auth } = vi.hoisted(() => ({ query: vi.fn(), auth: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => query(...args),
  useConvexAuth: () => auth(),
  usePaginatedQuery: () => ({
    results: [{ _id: "reply1", body: "A reader reply" }],
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
}));
vi.mock("@/lib/clipboard", () => ({
  copyText: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("./CommentCard", () => ({
  CommentCard: ({
    body,
    commentId,
    onReply,
  }: {
    body: string;
    commentId: string;
    onReply?: () => void;
  }) => (
    <article id={`comment-${commentId}`} tabIndex={-1}>
      {body}
      {onReply && (
        <button
          type="button"
          aria-label={`Reply to ${body}`}
          onClick={onReply}
        />
      )}
    </article>
  ),
}));
vi.mock("./CommentComposer", () => ({
  CommentComposer: ({
    replyToName,
    replyUnavailable,
  }: {
    replyToName?: string;
    replyUnavailable?: boolean;
  }) => (
    <form aria-label="Reply">
      <span>{replyToName}</span>
      {replyUnavailable && (
        <span role="status">
          This comment is no longer available for replies.
        </span>
      )}
    </form>
  ),
}));
const initialData = {
  post: {
    id: "post1",
    title: "Post title",
    authorName: "Author",
    publishedAt: 1,
    tags: ["Design"],
    commentCount: 2,
    imageUrl: null,
  },
  comment: { _id: "comment1", body: "The selected comment body" },
  nearby: [{ _id: "comment2", body: "Nearby comment" }],
} as unknown as FunctionReturnType<typeof api.comments.getCommentDestination>;
beforeEach(() => {
  query.mockReset();
  auth.mockReturnValue({ isLoading: false, isAuthenticated: true });
});
it("renders the selected comment from server data before the client query resolves", () => {
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(screen.getAllByRole("article").map((el) => el.textContent)).toEqual([
    "The selected comment body",
  ]);
  expect(screen.getByRole("link", { name: "Back to post" })).toHaveAttribute(
    "href",
    "/blog/post1",
  );
  expect(
    screen.getByText("2 comments in the conversation"),
  ).toBeInTheDocument();
  expect(screen.getByText("Design")).toBeInTheDocument();
  expect(screen.getByRole("form", { name: "Reply" })).toBeInTheDocument();
});
it("copies the focused page link from the header", async () => {
  vi.mocked(copyText).mockResolvedValue(undefined);
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  expect(copyText).toHaveBeenCalledWith(
    expect.stringContaining("/blog/post1/comments/comment1"),
  );
  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledWith("Link copied"),
  );
});
it("reports a clipboard failure without claiming the focused link was copied", async () => {
  vi.mocked(copyText).mockRejectedValueOnce(new Error("Clipboard unavailable"));
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith("Couldn't copy the link."),
  );
});
it("shows the original comment when the destination is a reply", () => {
  query.mockReturnValue({
    ...initialData,
    root: { _id: "root", body: "Original question" },
    nearby: [],
  });
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(screen.getByText("Original question")).toBeInTheDocument();
});
it("does not repeatedly reposition a legacy like link when live data changes", () => {
  window.history.replaceState(
    {},
    "",
    "/blog/post1/comments/comment1#comment-comment1-likes",
  );
  const position = vi
    .spyOn(notificationNavigation, "positionNotificationDestination")
    .mockReturnValue(true);
  const view = render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  query.mockReturnValue({ ...initialData, nearby: [] });
  view.rerender(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(position).toHaveBeenCalledTimes(1);
  position.mockRestore();
  window.history.replaceState({}, "", "/");
});
it("shows replies when opening a top-level comment", () => {
  query.mockReturnValue({
    ...initialData,
    comment: { _id: "comment1", body: "Original question", replyCount: 1 },
    nearby: [],
    root: null,
  });
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(screen.getByText("A reader reply")).toBeInTheDocument();
});
it("loads earlier replies around a direct destination", () => {
  const conversation = {
    ...initialData,
    root: { _id: "root", body: "Original" },
    nearby: [{ _id: "nearby", body: "Nearby reply" }],
    olderCount: 1,
    hasEarlierReplies: true,
    hasLaterReplies: false,
  };
  query.mockImplementation((_ref, args) =>
    args === "skip"
      ? undefined
      : args && typeof args === "object" && "direction" in args
        ? { page: [{ _id: "earlier", body: "Earlier reply" }], hasMore: false }
        : conversation,
  );
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  const load = screen.getByRole("button", { name: "Show earlier replies" });
  load.focus();
  fireEvent.click(load);
  expect(screen.getByRole("button", { name: "Earlier replies" })).toHaveFocus();
  expect(screen.getAllByRole("article").map((el) => el.textContent)).toEqual([
    "Original",
    "Earlier reply",
    "Nearby reply",
    "The selected comment body",
  ]);
});
it("updates or removes a reply target when its live identity changes", () => {
  let target = {
    _id: "comment2",
    body: "Nearby comment",
    authorName: "Before",
  };
  const replyData = {
    ...initialData,
    comment: {
      _id: "comment1",
      body: "The selected comment body",
      rootId: "root",
      authorId: "author1",
    },
    root: { _id: "root", body: "Original question", authorId: "author2" },
    nearby: [{ _id: "comment2", body: "Nearby comment", authorId: "author3" }],
    olderCount: 0,
    hasEarlierReplies: false,
    hasLaterReplies: false,
  } as unknown as FunctionReturnType<typeof api.comments.getCommentDestination>;
  query.mockImplementation((_ref, args) =>
    args === "skip"
      ? undefined
      : args?.commentId === "comment2"
        ? { ...replyData, comment: target }
        : replyData,
  );
  const view = render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={replyData}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Reply to Nearby comment" }),
  );
  expect(screen.getByRole("form", { name: "Reply" })).toHaveTextContent(
    "Before",
  );
  target = { ...target, authorName: "After" };
  view.rerender(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={replyData}
    />,
  );
  expect(screen.getByRole("form", { name: "Reply" })).toHaveTextContent(
    "After",
  );
  target = { ...target, deletedAt: 123 } as typeof target;
  view.rerender(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={replyData}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("no longer available");
  query.mockImplementation((_ref, args) =>
    args === "skip"
      ? undefined
      : args?.commentId === "comment2"
        ? { ...replyData, comment: null }
        : replyData,
  );
  view.rerender(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={replyData}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("no longer available");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("form", { name: "Reply" })).toBeInTheDocument();
});
it("skips viewer-aware reads during auth resolution while retaining initial content", () => {
  auth.mockReturnValue({ isLoading: true, isAuthenticated: false });
  render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(query).toHaveBeenLastCalledWith(expect.anything(), "skip");
  expect(screen.getByText("The selected comment body")).toBeInTheDocument();
});
it("responds to deletion instead of restoring stale server data", () => {
  query.mockReturnValue({ ...initialData, comment: null, nearby: [] });
  const { rerender } = render(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(
    screen.getByText("This comment is no longer available."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("The selected comment body"),
  ).not.toBeInTheDocument();
  query.mockReturnValue(null);
  rerender(
    <CommentDestination
      postId="post1"
      commentId="comment1"
      initialData={initialData}
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Post unavailable" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("form")).not.toBeInTheDocument();
});

afterEach(() => {
  vi.useRealTimers();
  document
    .querySelectorAll("[data-notification-drawer]")
    .forEach((el) => el.remove());
});
function mountDestination(
  data: FunctionReturnType<
    typeof api.comments.getCommentDestination
  > = initialData,
) {
  return render(
    <>
      <PublicNavigationFocus />
      <main>
        <CommentDestination
          postId="post1"
          commentId="comment1"
          initialData={data}
        />
      </main>
    </>,
  );
}
function drawer() {
  const el = document.createElement("div");
  el.setAttribute("data-notification-drawer", "");
  document.body.append(el);
  return el;
}
it("renders a public conversation for a logged-out reader", () => {
  auth.mockReturnValue({ isLoading: false, isAuthenticated: false });
  mountDestination();
  expect(screen.getByText("The selected comment body")).toBeInTheDocument();
  expect(screen.queryByText("Post unavailable")).not.toBeInTheDocument();
});
it("focuses the selected comment without scrolling", () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  mountDestination();
  expect(screen.getAllByRole("article")[0]).toHaveFocus();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  focus.mockRestore();
});
it("waits for drawer removal before focusing", async () => {
  const sheet = drawer();
  mountDestination();
  expect(screen.getAllByRole("article")[0]).not.toHaveFocus();
  await act(async () => {
    sheet.remove();
  });
  expect(screen.getAllByRole("article")[0]).toHaveFocus();
});
it("waits for a mobile navigation menu before focusing the selected comment", async () => {
  const menu = document.createElement("div");
  menu.setAttribute("data-navigation-menu", "");
  document.body.append(menu);
  render(
    <>
      <PublicNavigationFocus />
      <main>
        <CommentDestination
          postId="post1"
          commentId="comment1"
          initialData={initialData}
        />
      </main>
    </>,
  );
  expect(screen.getByText("The selected comment body")).not.toHaveFocus();
  menu.remove();
  await act(async () => {});
  expect(screen.getByText("The selected comment body")).toHaveFocus();
});
it("focuses the selected heading when the comment is missing", () => {
  mountDestination({ ...initialData!, comment: null, root: null, nearby: [] });
  expect(screen.getByRole("heading", { name: "Conversation" })).toHaveFocus();
});
it.each(["pointerdown", "keydown", "wheel", "touchstart", "input"])(
  "does not steal focus after %s",
  async (event) => {
    const sheet = drawer();
    mountDestination();
    fireEvent(document, new Event(event, { bubbles: true }));
    const link = screen.getByRole("link", { name: "Back to post" });
    link.focus();
    await act(async () => {
      sheet.remove();
    });
    expect(link).toHaveFocus();
  },
);
it("abandons focus after the drawer timeout", async () => {
  vi.useFakeTimers();
  const sheet = drawer();
  mountDestination();
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  await act(async () => {
    sheet.remove();
  });
  expect(screen.getAllByRole("article")[0]).not.toHaveFocus();
});
it("cleans up a pending focus on unmount", async () => {
  const sheet = drawer();
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const view = mountDestination();
  view.unmount();
  await act(async () => {
    sheet.remove();
  });
  expect(focus).not.toHaveBeenCalled();
  focus.mockRestore();
});
