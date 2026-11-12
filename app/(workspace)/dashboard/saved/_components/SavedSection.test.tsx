import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { authState, paginatedState, paginatedArgs, pushMock } = vi.hoisted(
  () => ({
    authState: vi.fn(),
    paginatedState: vi.fn(),
    paginatedArgs: vi.fn(),
    pushMock: vi.fn(),
  }),
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => authState(),
  useQuery: () => ({ userId: "user-1" }),
  usePaginatedQuery: (_query: unknown, args: unknown) => {
    paginatedArgs(args);
    return paginatedState();
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    bookmarks: {
      getBookmarkedPosts: "getBookmarkedPosts",
    },
    users: {
      getCurrentUser: "getCurrentUser",
    },
  },
}));

vi.mock("@/components/web/CollectionPostCard", async () => {
  const Link = (await import("next/link")).default;
  return {
    CollectionPostCard: ({
      title,
      tags,
      authorName,
      isLiked,
      isBookmarked,
    }: {
      title: string;
      tags?: string[];
      authorName: string | null;
      isLiked: boolean;
      isBookmarked: boolean;
    }) => (
      <article data-slot="card">
        <Link href="/u/author">{authorName}</Link>
        <Link href={`/blog/${title}`}>{title}</Link>
        {(tags ?? []).map((tag) => (
          <Link key={tag} href={`/blog?tag=${tag}`}>
            {tag}
          </Link>
        ))}
        {/* Titles with "locked like" or "locked bookmark" pin disabled toggles for fallback tests. */}
        {isLiked && (
          <button
            aria-label={`Unlike ${title}`}
            aria-pressed="true"
            disabled={title.includes("locked like")}
          >
            Unlike
          </button>
        )}
        {isBookmarked && (
          <button
            aria-label={`Remove ${title}`}
            aria-pressed="true"
            disabled={title.includes("locked bookmark")}
          >
            Remove
          </button>
        )}
      </article>
    ),
  };
});

import { SavedSection } from "./SavedSection";

const post = {
  _id: "post-1",
  title: "A saved post",
  body: "Post body",
  imageUrl: null,
  commentCount: 0,
  likeCount: 1,
  isLiked: false,
  createdAt: 1_700_000_000_000,
  addedAt: 1_700_000_000_000,
  authorId: "author-1",
  authorName: "Author",
  authorAvatarUrl: null,
  tags: [],
};

const nextPost = {
  ...post,
  _id: "post-2",
  title: "Another saved post",
  authorName: "Second Author",
};

describe("SavedSection", () => {
  it("exposes a status while loading more saved posts", () => {
    paginatedState.mockReturnValue({
      results: [post],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    render(<SavedSection />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading more saved posts",
    );
  });

  beforeEach(() => {
    authState.mockReturnValue({ isAuthenticated: true, isLoading: false });
    paginatedState.mockReturnValue({
      results: [],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    paginatedArgs.mockReset();
    pushMock.mockReset();
  });

  it("redirects unauthenticated users and skips the saved query", async () => {
    authState.mockReturnValue({ isAuthenticated: false, isLoading: false });
    window.history.replaceState({}, "", "/dashboard/saved");

    render(<SavedSection />);

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith(
        "/auth/login?returnTo=%2Fdashboard%2Fsaved",
      ),
    );
    expect(paginatedArgs).toHaveBeenCalledWith("skip");
  });

  it("announces authentication loading status", () => {
    authState.mockReturnValue({ isAuthenticated: false, isLoading: true });

    render(<SavedSection />);

    expect(
      screen.getByRole("status", { name: "Loading saved posts" }),
    ).toBeInTheDocument();
  });

  it("announces saved post loading status", () => {
    paginatedState.mockReturnValue({
      results: [],
      status: "LoadingFirstPage",
      loadMore: vi.fn(),
      isLoading: true,
    });

    render(<SavedSection />);

    expect(
      screen.getByRole("status", { name: "Loading saved posts" }),
    ).toBeInTheDocument();
  });

  it("offers the Blog when there are no saved posts", () => {
    render(<SavedSection />);

    expect(screen.getByText("No saved posts yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore Blog" })).toHaveAttribute(
      "href",
      "/blog",
    );
    expect(paginatedArgs).toHaveBeenCalledWith({});
  });

  it("keeps loading available when the current page only contains unavailable posts", async () => {
    const loadMore = vi.fn();
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [],
      status: "CanLoadMore",
      loadMore,
      isLoading: false,
    });

    render(<SavedSection />);

    expect(screen.queryByText("No saved posts yet")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(loadMore).toHaveBeenCalledWith(12);
  });

  it("requests and renders a subsequent page of saved posts", async () => {
    let page = 1;
    const loadMore = vi.fn(() => {
      page = 2;
    });
    const user = userEvent.setup();
    paginatedState.mockImplementation(() => ({
      results: page === 1 ? [post] : [post, nextPost],
      status: "CanLoadMore",
      loadMore,
      isLoading: false,
    }));

    const { rerender } = render(<SavedSection />);

    expect(screen.getByText("A saved post")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(loadMore).toHaveBeenCalledWith(12);

    rerender(<SavedSection />);

    expect(screen.getByText("Another saved post")).toBeInTheDocument();
  });

  it("moves focus to the nearest surviving item when a saved post is removed", async () => {
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove Another saved post" }),
      ).toHaveFocus(),
    );
  });

  it.each(["insertion", "removal"] as const)(
    "uses the focused card's latest position after an earlier %s",
    (change) => {
      const earlierPost = { ...post, _id: "earlier", title: "Earlier post" };
      const successorPost = {
        ...post,
        _id: "successor",
        title: "Successor post",
      };
      const lastPost = { ...post, _id: "last", title: "Last post" };
      const setResults = (results: (typeof post)[]) =>
        paginatedState.mockReturnValue({
          results,
          status: "CanLoadMore",
          loadMore: vi.fn(),
          isLoading: false,
        });
      setResults(
        change === "insertion"
          ? [post, nextPost, successorPost, lastPost]
          : [earlierPost, post, nextPost, successorPost, lastPost],
      );
      const { rerender } = render(<SavedSection />);
      const focused = screen.getByRole("button", {
        name: "Remove Another saved post",
      });
      focused.focus();

      setResults(
        change === "insertion"
          ? [earlierPost, post, nextPost, successorPost, lastPost]
          : [post, nextPost, successorPost, lastPost],
      );
      rerender(<SavedSection />);
      expect(
        screen.getByRole("button", { name: "Remove Another saved post" }),
      ).toBe(focused);
      expect(focused).toHaveFocus();

      setResults(
        change === "insertion"
          ? [earlierPost, post, successorPost, lastPost]
          : [post, successorPost, lastPost],
      );
      rerender(<SavedSection />);
      expect(
        screen.getByRole("button", { name: "Remove Successor post" }),
      ).toHaveFocus();
    },
  );

  it.each(["insertion", "removal"] as const)(
    "refreshes the pagination boundary after an earlier %s while Load more stays focused",
    (change) => {
      const earlierPost = { ...post, _id: "earlier", title: "Earlier post" };
      const setPage = (results: (typeof post)[], status = "CanLoadMore") =>
        paginatedState.mockReturnValue({
          results,
          status,
          loadMore: vi.fn(),
          isLoading: status === "LoadingMore",
        });
      setPage(change === "insertion" ? [post] : [earlierPost, post]);
      const { rerender } = render(<SavedSection />);
      const focused = screen.getByRole("button", { name: "Load more" });
      focused.focus();

      const currentPosts =
        change === "insertion" ? [earlierPost, post] : [post];
      setPage(currentPosts);
      rerender(<SavedSection />);
      expect(screen.getByRole("button", { name: "Load more" })).toBe(focused);
      expect(focused).toHaveFocus();

      setPage(currentPosts, "LoadingMore");
      rerender(<SavedSection />);
      setPage([...currentPosts, nextPost]);
      rerender(<SavedSection />);
      expect(screen.getByRole("link", { name: "Second Author" })).toHaveFocus();
    },
  );

  it("moves focus to the recovery link when the last saved post is removed", async () => {
    paginatedState.mockReturnValue({
      results: [post],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Explore Blog" })).toHaveFocus(),
    );
  });

  it("restores focus when a paginated refill replaces a removed saved post", async () => {
    const thirdPost = { ...post, _id: "post-3", title: "A third saved post" };
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    // The refilled page keeps two items, replacing the removed one.
    paginatedState.mockReturnValue({
      results: [nextPost, thirdPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove Another saved post" }),
      ).toHaveFocus(),
    );
  });

  it("restores focus to the same toggle when items have different tag counts", async () => {
    const taggedPost = {
      ...post,
      _id: "post-2",
      title: "A tagged saved post",
      tags: ["alpha", "beta"],
    };
    paginatedState.mockReturnValue({
      results: [post, taggedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [taggedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove A tagged saved post" }),
      ).toHaveFocus(),
    );
  });

  it("restores focus to the first enabled control when the matching toggle is disabled", async () => {
    const lockedPost = {
      ...post,
      _id: "post-2",
      title: "A locked bookmark post",
    };
    paginatedState.mockReturnValue({
      results: [post, lockedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [lockedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Author" })).toHaveFocus(),
    );
  });

  it("moves focus to the first appended item after activating Load more", async () => {
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [post],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Load more" }).focus();
    await user.keyboard("{Enter}");

    // The pagination control unmounts while the next page loads.
    paginatedState.mockReturnValue({
      results: [post],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    // The next page arrives and appends after the existing item.
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Second Author" })).toHaveFocus(),
    );
  });

  it("keeps focus on the replacement Load more when the next page appends nothing", async () => {
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Load more" }).focus();
    await user.keyboard("{Enter}");

    // The pagination control unmounts while the next page loads.
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    // The page contained only unavailable posts: nothing was appended and
    // more pages remain, so the replacement control keeps focus.
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Load more" })).toHaveFocus(),
    );
  });

  it("moves focus to the last item when the final page appends nothing", async () => {
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Load more" }).focus();
    await user.keyboard("{Enter}");

    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    // The unavailable page was the last one, so the pagination control
    // disappears and focus returns to the final item.
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Second Author" })).toHaveFocus(),
    );
  });

  it("keeps tracking a repeated Load more after a page appends nothing", async () => {
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Load more" }).focus();
    await user.keyboard("{Enter}");

    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Load more" })).toHaveFocus(),
    );

    // A directly repeated activation is still tracked; this page exhausts
    // the list, so focus returns to the final item.
    await user.keyboard("{Enter}");
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Second Author" })).toHaveFocus(),
    );
  });

  it("restores focus again when the control it restored is later removed", async () => {
    paginatedState.mockReturnValue({
      results: [post, nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [nextPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove Another saved post" }),
      ).toHaveFocus(),
    );

    // Removing the item that received the restored focus restores again.
    paginatedState.mockReturnValue({
      results: [],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Explore Blog" })).toHaveFocus(),
    );
  });

  it("does not substitute a different toggle when the recorded one is disabled", async () => {
    const likedSavedPost = {
      ...post,
      _id: "post-1",
      title: "A liked saved post",
      isLiked: true,
    };
    const lockedPost = {
      ...post,
      _id: "post-2",
      title: "A locked like post",
      isLiked: true,
      isBookmarked: true,
    };
    paginatedState.mockReturnValue({
      results: [likedSavedPost, lockedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Remove A liked saved post" }).focus();

    paginatedState.mockReturnValue({
      results: [lockedPost],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove A locked like post" }),
      ).toHaveFocus(),
    );
  });

  it("moves focus to the first appended item after Load more on an empty page", async () => {
    const user = userEvent.setup();
    paginatedState.mockReturnValue({
      results: [],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });

    const { rerender } = render(<SavedSection />);
    screen.getByRole("button", { name: "Load more" }).focus();
    await user.keyboard("{Enter}");

    // The empty page swaps to a spinner without the list root while loading.
    paginatedState.mockReturnValue({
      results: [],
      status: "LoadingMore",
      loadMore: vi.fn(),
      isLoading: true,
    });
    rerender(<SavedSection />);

    // The next page arrives and renders the first card.
    paginatedState.mockReturnValue({
      results: [post],
      status: "CanLoadMore",
      loadMore: vi.fn(),
      isLoading: false,
    });
    rerender(<SavedSection />);

    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Author" })).toHaveFocus(),
    );
  });
});
