import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
  authState,
  paramsState,
  pushMock,
  replaceMock,
  paginatedQueryArgsMock,
  paginatedQueryOptionsMock,
  queryArgsMock,
  paginatedQueryState,
  queryState,
} = vi.hoisted(() => ({
  authState: vi.fn(),
  paramsState: vi.fn(),
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  paginatedQueryArgsMock: vi.fn(),
  paginatedQueryOptionsMock: vi.fn(),
  queryArgsMock: vi.fn(),
  paginatedQueryState: vi.fn(),
  queryState: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => paramsState(),
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => authState(),
  useMutation: () => vi.fn(),
  usePaginatedQuery: (_query: unknown, args: unknown, options: unknown) => {
    paginatedQueryArgsMock(args);
    paginatedQueryOptionsMock(options);
    return paginatedQueryState();
  },
  useQuery: (_query: unknown, args: unknown) => {
    queryArgsMock(args);
    return queryState();
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    comments: {
      createComment: "createComment",
      getCommentsByPostId: "getCommentsByPostId",
      getViewerId: "getViewerId",
    },
    posts: { getPostById: "getPostById" },
    users: { getCurrentUser: "getCurrentUser" },
  },
}));

vi.mock("./CommentCard", () => ({
  CommentCard: ({ body, onReply }: { body: string; onReply?: () => void }) => (
    <article>
      {body}
      {onReply && (
        <button type="button" onClick={onReply}>
          Reply
        </button>
      )}
    </article>
  ),
}));

import { CommentSection } from "./CommentSection";

describe("CommentSection", () => {
  beforeEach(() => {
    authState.mockReturnValue({ isAuthenticated: false, isLoading: false });
    paramsState.mockReturnValue({ postId: "post-1" });
    paginatedQueryArgsMock.mockClear();
    paginatedQueryOptionsMock.mockClear();
    queryArgsMock.mockClear();
    paginatedQueryState.mockReturnValue({
      results: [],
      status: "Exhausted",
      isLoading: false,
      loadMore: vi.fn(),
    });
    queryState.mockReturnValue("user-1");
  });

  it("shows auth CTAs with the current location to anonymous visitors", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/blog/post-1?tab=comments#reply");

    render(<CommentSection initialTotalCount={0} />);

    expect(
      screen.getByPlaceholderText("Join the conversation..."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(pushMock).toHaveBeenCalledWith(
      "/auth/login?returnTo=%2Fblog%2Fpost-1%3Ftab%3Dcomments%23reply",
    );
    await user.click(screen.getByRole("button", { name: /sign up/i }));
    expect(pushMock).toHaveBeenCalledWith(
      "/auth/sign-up?returnTo=%2Fblog%2Fpost-1%3Ftab%3Dcomments%23reply",
    );
  });

  it("links the article count to the full conversation and avoids a self-link there", () => {
    const view = render(<CommentSection initialTotalCount={3} />);
    expect(screen.getByRole("link", { name: "3 comments" })).toHaveAttribute(
      "href",
      "/blog/post-1/comments",
    );
    view.rerender(<CommentSection initialTotalCount={3} fullPage />);
    expect(
      screen.queryByRole("link", { name: "3 comments" }),
    ).not.toBeInTheDocument();
  });

  it("renders the conversation header and total", () => {
    render(<CommentSection initialTotalCount={3} />);
    expect(
      screen.getByRole("heading", { name: "Conversation" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 comments")).toBeInTheDocument();
  });

  it("skips public comment reads while authentication resolves", () => {
    authState.mockReturnValue({ isAuthenticated: false, isLoading: true });

    render(<CommentSection initialTotalCount={0} />);

    expect(paginatedQueryArgsMock).toHaveBeenLastCalledWith("skip");
    expect(queryArgsMock).toHaveBeenLastCalledWith("skip");
  });

  it("reads comments publicly after anonymous authentication resolves", () => {
    render(<CommentSection initialTotalCount={0} />);

    expect(paginatedQueryArgsMock).toHaveBeenLastCalledWith({
      postId: "post-1",
    });
    expect(queryArgsMock).toHaveBeenCalledWith({ postId: "post-1" });
  });

  it("uses the supported 20-comment page size", async () => {
    const user = userEvent.setup();
    const loadMore = vi.fn();
    paginatedQueryState.mockReturnValue({
      results: [],
      status: "CanLoadMore",
      isLoading: false,
      loadMore,
    });

    render(<CommentSection initialTotalCount={1} />);

    expect(paginatedQueryOptionsMock).toHaveBeenLastCalledWith({
      initialNumItems: 20,
    });
    await user.click(
      screen.getByRole("button", { name: /show more comments/i }),
    );
    expect(loadMore).toHaveBeenCalledWith(20);
  });

  it("reads comments with the authenticated client after authentication resolves", () => {
    authState.mockReturnValue({ isAuthenticated: true, isLoading: false });

    render(<CommentSection initialTotalCount={0} />);

    expect(paginatedQueryArgsMock).toHaveBeenLastCalledWith({
      postId: "post-1",
    });
    expect(queryArgsMock).toHaveBeenCalledWith({ postId: "post-1" });
  });

  it("renders public comment bodies for signed-out visitors", () => {
    paginatedQueryState.mockReturnValue({
      results: [
        {
          _id: "comment-1",
          authorName: "Ada",
          body: "A public comment",
          createdAt: 0,
          authorId: "author-1",
          authorAvatarUrl: null,
          isLiked: false,
          likeCount: 0,
        },
      ],
      status: "Exhausted",
      isLoading: false,
      loadMore: vi.fn(),
    });

    render(<CommentSection initialTotalCount={1} />);

    expect(screen.getByText("A public comment")).toBeInTheDocument();
    expect(screen.queryByText("Loading conversation...")).toBeNull();
  });

  it("offers a control to expand a comment's replies", () => {
    paginatedQueryState.mockReturnValue({
      results: [
        {
          _id: "comment-1",
          authorName: "Ada",
          body: "Question",
          createdAt: 0,
          authorId: "author-1",
          authorAvatarUrl: null,
          isLiked: false,
          likeCount: 0,
          replyCount: 2,
        },
      ],
      status: "Exhausted",
      isLoading: false,
      loadMore: vi.fn(),
    });
    render(<CommentSection initialTotalCount={3} />);
    expect(
      screen.getByRole("button", { name: "Show 2 replies" }),
    ).toHaveAttribute("aria-expanded", "false");
  });
  it("opens and cancels a reply with a named target", async () => {
    const user = userEvent.setup();
    authState.mockReturnValue({ isAuthenticated: true, isLoading: false });
    paginatedQueryState.mockReturnValue({
      results: [
        {
          _id: "comment-1",
          authorName: "Ada",
          body: "Question",
          createdAt: 0,
          authorId: "author-1",
          authorAvatarUrl: null,
          isLiked: false,
          likeCount: 0,
        },
      ],
      status: "Exhausted",
      isLoading: false,
      loadMore: vi.fn(),
    });
    render(<CommentSection initialTotalCount={1} />);
    await user.click(screen.getByRole("button", { name: "Reply" }));
    expect(screen.getByRole("textbox", { name: "Reply" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("textbox", { name: "Reply" }),
    ).not.toBeInTheDocument();
  });
  it("opens legacy comment anchors directly without loading the entire thread", () => {
    window.history.replaceState({}, "", "/blog/post-1#comment-abc123");
    render(<CommentSection initialTotalCount={50} />);
    expect(replaceMock).toHaveBeenCalledWith("/blog/post-1/comments/abc123");
    window.history.replaceState({}, "", "/");
  });
});
