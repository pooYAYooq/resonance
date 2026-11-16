import { getFunctionName, type FunctionReference } from "convex/server";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardOverview } from "./DashboardOverview";

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isLoading: false },
  reads: new Map<string, unknown>(),
  readArgs: vi.fn(),
  markRead: vi.fn().mockResolvedValue(null),
}));
vi.mock("convex/react", () => ({
  useConvexAuth: () => mocks.auth,
  useQuery: (ref: FunctionReference<"query">, args: unknown) => {
    const name = getFunctionName(ref);
    mocks.readArgs(name, args);
    if (args === "skip") return undefined;
    if (mocks.reads.has(name)) return mocks.reads.get(name);
    return name === "bookmarks:isBookmarked" ? false : [];
  },
  usePaginatedQuery: (ref: FunctionReference<"query">, args: unknown) => {
    const name = getFunctionName(ref);
    mocks.readArgs(name, args);
    return {
      results: args === "skip" ? [] : (mocks.reads.get(name) ?? []),
      isLoading: false,
    };
  },
  useMutation: () => mocks.markRead,
}));
vi.mock("@/components/web/WelcomeDialog", () => ({
  WelcomeDialog: () => null,
}));
vi.mock("@/components/web/BookmarkButton", () => ({
  BookmarkButton: ({
    postId,
    isBookmarked,
  }: {
    postId: string;
    isBookmarked: boolean;
  }) => (
    <button>
      {isBookmarked ? "Remove" : "Save"} {postId}
    </button>
  ),
}));

const featured = [
  {
    _id: "post-one",
    title: "The long way home",
    authorName: "Maya",
    excerpt: "A familiar walk seen differently.",
    tags: ["Design"],
    imageUrl: null,
  },
  {
    _id: "post-two",
    title: "A quieter street",
    authorName: "Alex",
    excerpt: "A second perspective.",
    tags: [],
    imageUrl: null,
  },
];
const featuredPostIds = ["post-one", "post-two"];

describe("DashboardOverview", () => {
  beforeEach(() => {
    mocks.auth.isLoading = false;
    mocks.reads.clear();
    vi.clearAllMocks();
  });

  it("shows a usable Dashboard when there are no picks or personal actions", () => {
    mocks.reads.set("discover:getTopics", [
      { tag: "Design", publishedCount: 1 },
    ]);
    render(<DashboardOverview featuredPostIds={[]} />);
    expect(
      screen.getByRole("searchbox", { name: "Search published posts" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New Post" })).toHaveAttribute(
      "href",
      "/create",
    );
    expect(screen.getByRole("link", { name: "Design 1 post" })).toHaveAttribute(
      "href",
      "/blog?tag=Design#blog-results",
    );
    expect(
      screen.queryByRole("region", { name: "Featured articles" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Pick up where you left off" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    { picks: featured, showsBrowseLink: false },
    { picks: [], showsBrowseLink: true },
  ])(
    "waits for the picks before showing the empty fallback ($showsBrowseLink)",
    ({ picks, showsBrowseLink }) => {
      mocks.reads.set("discover:getFeaturedPosts", undefined);
      const { rerender } = render(
        <DashboardOverview featuredPostIds={featuredPostIds} />,
      );

      expect(
        screen.getByRole("status", { name: "Loading dashboard" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("searchbox", { name: "Search published posts" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Browse Blog" }),
      ).not.toBeInTheDocument();

      mocks.reads.set("discover:getFeaturedPosts", picks);
      rerender(<DashboardOverview featuredPostIds={featuredPostIds} />);

      expect(
        screen.queryByRole("status", { name: "Loading dashboard" }),
      ).not.toBeInTheDocument();
      expect(Boolean(screen.queryByRole("link", { name: "Browse Blog" }))).toBe(
        showsBrowseLink,
      );
      expect(
        Boolean(screen.queryByRole("region", { name: "Featured articles" })),
      ).toBe(!showsBrowseLink);
    },
  );

  it("shows the top four canonical topics in Blog order with their published counts", () => {
    mocks.reads.set("discover:getTopics", [
      { tag: "Technology", publishedCount: 2 },
      { tag: "Design", publishedCount: 4 },
      { tag: "Software", publishedCount: 1 },
      { tag: "Culture", publishedCount: 4 },
      { tag: "Unknown", publishedCount: 20 },
      { tag: "Business", publishedCount: 3 },
    ]);
    render(<DashboardOverview featuredPostIds={[]} />);

    const topics = screen.getByRole("region", { name: "Hot topics" });
    expect(within(topics).getAllByRole("link")).toEqual([
      within(topics).getByRole("link", { name: "Culture 4 posts" }),
      within(topics).getByRole("link", { name: "Design 4 posts" }),
      within(topics).getByRole("link", { name: "Business 3 posts" }),
      within(topics).getByRole("link", { name: "Technology 2 posts" }),
    ]);
  });

  it("keeps focus on the carousel control and changes the Read and Save target together", async () => {
    mocks.reads.set("discover:getFeaturedPosts", featured);
    render(<DashboardOverview featuredPostIds={featuredPostIds} />);
    const carousel = screen.getByRole("region", { name: "Featured articles" });
    const first = within(carousel).getByRole("button", {
      name: /Show article 1/,
    });
    const second = within(carousel).getByRole("button", {
      name: /Show article 2/,
    });
    expect(first).toHaveAttribute("aria-current", "true");
    await userEvent.click(second);
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("aria-current", "true");
    expect(first).not.toHaveAttribute("aria-current");
    expect(within(carousel).getByRole("status")).toHaveTextContent("2 of 2");
    expect(within(carousel).getAllByRole("heading")).toHaveLength(1);
    expect(within(carousel).getByText("A second perspective.")).toBeVisible();
    expect(
      within(carousel).getByRole("link", { name: "Read article" }),
    ).toHaveAttribute("href", "/blog/post-two");
    expect(
      within(carousel).getByRole("button", { name: "Save post-two" }),
    ).toBeInTheDocument();
  });

  it("wraps in both directions with the previous and next arrow controls", async () => {
    mocks.reads.set("discover:getFeaturedPosts", featured);
    render(<DashboardOverview featuredPostIds={featuredPostIds} />);
    const carousel = within(
      screen.getByRole("region", { name: "Featured articles" }),
    );
    await userEvent.click(
      carousel.getByRole("button", { name: "Previous article" }),
    );
    expect(
      carousel.getByRole("heading", { name: "A quieter street" }),
    ).toBeVisible();
    await userEvent.click(
      carousel.getByRole("button", { name: "Next article" }),
    );
    expect(
      carousel.getByRole("heading", { name: "The long way home" }),
    ).toBeVisible();
  });

  it("tracks a horizontal drag, then selects the adjacent article on release", () => {
    mocks.reads.set("discover:getFeaturedPosts", featured);
    render(<DashboardOverview featuredPostIds={featuredPostIds} />);
    const carousel = within(
      screen.getByRole("region", { name: "Featured articles" }),
    );
    const track = carousel.getByTestId("featured-cover-track");
    const pointer = { pointerType: "touch", pointerId: 1, isPrimary: true };

    fireEvent.pointerDown(track, { ...pointer, clientX: 230, clientY: 75 });
    fireEvent.pointerMove(track, { ...pointer, clientX: 155, clientY: 79 });
    expect(track.style.transform).toContain("-75px");
    expect(
      carousel.getByRole("heading", { name: "The long way home" }),
    ).toBeVisible();
    fireEvent.pointerUp(track, { ...pointer, clientX: 80, clientY: 83 });
    expect(
      carousel.getByRole("heading", { name: "A quieter street" }),
    ).toBeVisible();
    expect(track.style.transform).toContain("-200%");

    fireEvent.pointerDown(track, { ...pointer, clientX: 80, clientY: 75 });
    fireEvent.pointerMove(track, { ...pointer, clientX: 88, clientY: 160 });
    fireEvent.pointerUp(track, { ...pointer, clientX: 170, clientY: 220 });
    expect(
      carousel.getByRole("heading", { name: "A quieter street" }),
    ).toBeVisible();

    fireEvent.pointerDown(track, { ...pointer, clientX: 80, clientY: 75 });
    fireEvent.pointerMove(track, { ...pointer, clientX: 99, clientY: 77 });
    fireEvent.pointerUp(track, { ...pointer, clientX: 99, clientY: 77 });
    expect(track.style.transform).toContain("-200%");
    expect(
      carousel.getByRole("heading", { name: "A quieter street" }),
    ).toBeVisible();

    fireEvent.pointerDown(track, { ...pointer, clientX: 80, clientY: 75 });
    fireEvent.pointerCancel(track, pointer);
    fireEvent.pointerUp(track, { ...pointer, clientX: 230, clientY: 83 });
    expect(
      carousel.getByRole("heading", { name: "A quieter street" }),
    ).toBeVisible();

    fireEvent.pointerDown(track, { ...pointer, clientX: 80, clientY: 75 });
    fireEvent.pointerUp(track, { ...pointer, clientX: 230, clientY: 83 });
    expect(
      carousel.getByRole("heading", { name: "The long way home" }),
    ).toBeVisible();
  });

  it("shows one valid feature without navigation controls", () => {
    mocks.reads.set("discover:getFeaturedPosts", [featured[1]]);
    render(<DashboardOverview featuredPostIds={featuredPostIds} />);
    expect(
      screen.getByRole("heading", { name: "A quieter street" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Choose a featured article" }),
    ).not.toBeInTheDocument();
  });

  it("waits for the current article’s saved state before allowing a toggle", () => {
    mocks.reads.set("discover:getFeaturedPosts", [featured[0]]);
    mocks.reads.set("bookmarks:isBookmarked", undefined);
    const { rerender } = render(
      <DashboardOverview featuredPostIds={featuredPostIds} />,
    );
    expect(
      screen.queryByRole("button", { name: /^Save/ }),
    ).not.toBeInTheDocument();
    mocks.reads.set("bookmarks:isBookmarked", true);
    rerender(<DashboardOverview featuredPostIds={featuredPostIds} />);
    expect(
      screen.getByRole("button", { name: "Remove post-one" }),
    ).toBeEnabled();
  });

  it("skips private reads while auth resolves", () => {
    mocks.auth.isLoading = true;
    render(<DashboardOverview featuredPostIds={[]} />);
    for (const name of [
      "posts:getDrafts",
      "notifications:getNotifications",
      "bookmarks:getBookmarkedPosts",
    ]) {
      expect(mocks.readArgs).toHaveBeenCalledWith(name, "skip");
    }
  });

  it("links to the pending edit, unread reply and saved article directly", () => {
    mocks.reads.set("posts:getDrafts", [
      { _id: "draft-1", sourcePostId: "live-1", title: "Pending update" },
    ]);
    mocks.reads.set("notifications:getNotifications", [
      { _id: "read", type: "comment", isReply: true, readAt: 9 },
      {
        _id: "reply",
        type: "comment",
        isReply: true,
        postId: "post-one",
        commentId: "comment-1",
        actorName: "Maya",
        postTitle: "The long way home",
      },
    ]);
    mocks.reads.set("bookmarks:getBookmarkedPosts", [
      { _id: "saved-1", title: "Saved article" },
    ]);
    render(<DashboardOverview featuredPostIds={[]} />);
    expect(screen.getByRole("link", { name: /resume draft/i })).toHaveAttribute(
      "href",
      "/create?editPostId=live-1",
    );
    expect(screen.getByRole("link", { name: /unread reply/i })).toHaveAttribute(
      "href",
      "/blog/post-one/comments/comment-1",
    );
    expect(
      screen.getByRole("link", { name: /latest saved post/i }),
    ).toHaveAttribute("href", "/blog/saved-1");
  });
});
