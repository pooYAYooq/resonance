import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { authState, userState, paginatedState, paginatedArgs } = vi.hoisted(
  () => ({
    authState: vi.fn(),
    userState: vi.fn(),
    paginatedState: vi.fn(),
    paginatedArgs: vi.fn(),
  }),
);

vi.mock("convex/react", () => ({
  useConvexAuth: () => authState(),
  useQuery: (_query: unknown, args: unknown) =>
    args === "skip" ? undefined : userState(),
  usePaginatedQuery: (_query: unknown, args: unknown) => {
    paginatedArgs(args);
    return paginatedState();
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    users: { getCurrentUser: "getCurrentUser" },
    posts: { getPostsByAuthorId: "getPostsByAuthorId" },
  },
}));

vi.mock("@/components/web/PostCard", () => ({
  PostCard: ({
    title,
    authorActions,
  }: {
    title: string;
    authorActions?: React.ReactNode;
  }) => (
    <article>
      {title}
      {authorActions}
    </article>
  ),
}));

import { PublishedPreview } from "./PublishedPreview";

describe("PublishedPreview", () => {
  beforeEach(() => {
    authState.mockReturnValue({ isAuthenticated: true, isLoading: false });
    userState.mockReturnValue({ userId: "user-1" });
    paginatedState.mockReturnValue({
      results: [],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });
    paginatedArgs.mockReset();
  });

  it("offers account recovery when the user record is unavailable", () => {
    userState.mockReturnValue(null);
    render(<PublishedPreview />);
    expect(
      screen.getByText("We could not find your account"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Account recovery" }),
    ).toHaveAttribute("href", "/settings");
  });

  it("skips private queries until authentication resolves", () => {
    authState.mockReturnValue({ isAuthenticated: false, isLoading: true });
    userState.mockClear();
    render(<PublishedPreview />);
    expect(userState).not.toHaveBeenCalled();
    expect(paginatedArgs).toHaveBeenCalledWith("skip");
  });

  it("renders an independent loading state", () => {
    paginatedState.mockReturnValue({
      results: [],
      status: "LoadingFirstPage",
      loadMore: vi.fn(),
      isLoading: true,
    });

    render(<PublishedPreview />);

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("offers a full published section link when empty", () => {
    render(<PublishedPreview />);

    expect(screen.getByText("No published posts yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View My Posts" })).toHaveAttribute(
      "href",
      "/dashboard/published",
    );
  });

  it("scopes recent posts to the current user", () => {
    paginatedState.mockReturnValue({
      results: [{ _id: "post-1", title: "A published post" }],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });

    render(<PublishedPreview />);

    expect(paginatedArgs).toHaveBeenCalledWith({ authorId: "user-1" });
    expect(screen.getByText("A published post")).toBeInTheDocument();
  });

  it("renders Edit and View Post actions for the published preview", () => {
    paginatedState.mockReturnValue({
      results: [{ _id: "post-1", title: "A published post" }],
      status: "Exhausted",
      loadMore: vi.fn(),
      isLoading: false,
    });

    render(<PublishedPreview />);

    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/create?editPostId=post-1",
    );
    expect(screen.getByRole("link", { name: "View Post" })).toHaveAttribute(
      "href",
      "/blog/post-1",
    );
  });
});
