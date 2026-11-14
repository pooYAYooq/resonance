/**
 * Component tests for CommentCard: author/body rendering, role badges, own
 * comment treatment, permalink timestamp, actions, and deletion.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { copyText } from "@/lib/clipboard";
import { CommentCard } from "./CommentCard";
import type { Id } from "@/convex/_generated/dataModel";

vi.mock("convex/react", () => ({
  useConvexAuth: () => ({ isAuthenticated: true, isLoading: false }),
  useMutation: () => vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/clipboard", () => ({
  copyText: vi.fn(),
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    comments: { editComment: "editComment", deleteComment: "deleteComment" },
    likes: {
      toggleLike: "toggleLike",
      toggleCommentLike: "toggleCommentLike",
    },
  },
}));

const baseProps = {
  commentId: "comment-1" as Id<"comments">,
  postId: "post-1" as Id<"posts">,
  authorName: "Alice",
  authorUsername: "alice",
  body: "Great post!",
  createdAt: 1_000,
  authorId: "user-2",
  authorAvatarUrl: null,
  isLiked: false,
  likeCount: 0,
};

async function openMore(name = "More actions for Alice's comment") {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name }));
}

describe("CommentCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("discards an unsaved edit when the viewer changes", async () => {
    const user = userEvent.setup();
    const view = render(
      <CommentCard {...baseProps} viewerId={baseProps.authorId} />,
    );
    await openMore();
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    await user.clear(screen.getByRole("textbox", { name: "Edit comment" }));
    await user.type(
      screen.getByRole("textbox", { name: "Edit comment" }),
      "Private draft",
    );
    view.rerender(<CommentCard {...baseProps} viewerId="other" />);
    expect(screen.queryByDisplayValue("Private draft")).not.toBeInTheDocument();
    view.rerender(<CommentCard {...baseProps} viewerId={baseProps.authorId} />);
    expect(screen.queryByDisplayValue("Private draft")).not.toBeInTheDocument();
  });

  it("renders the author name and body", () => {
    render(<CommentCard {...baseProps} body="Hello world" />);
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Hello world")).toBeInTheDocument();
  });

  it("renders the comment like count from props", () => {
    render(<CommentCard {...baseProps} likeCount={9} />);
    expect(screen.getByText("9")).toBeInTheDocument();
  });

  it("uses the 'Like this comment' aria-label when not liked", () => {
    render(<CommentCard {...baseProps} isLiked={false} />);
    expect(
      screen.getByRole("button", { name: "Like this comment" }),
    ).toBeInTheDocument();
  });

  it("uses the 'Unlike this comment' aria-label when liked", () => {
    render(<CommentCard {...baseProps} isLiked={true} />);
    expect(
      screen.getByRole("button", { name: "Unlike this comment" }),
    ).toBeInTheDocument();
  });

  it("links the author name to the username address when present", () => {
    render(<CommentCard {...baseProps} />);
    expect(screen.getByRole("link", { name: "Alice" })).toHaveAttribute(
      "href",
      "/u/alice",
    );
  });

  it("renders a plain author label when there is no username", () => {
    render(<CommentCard {...baseProps} authorUsername={null} />);
    expect(screen.queryByRole("link", { name: "Alice" })).toBeNull();
    expect(screen.getByText("Alice")).toBeInTheDocument();
  });

  it("shows the Author badge for the post author", () => {
    render(<CommentCard {...baseProps} isPostAuthor />);
    expect(screen.getByText("Author")).toBeInTheDocument();
  });

  it("marks the viewer's own comment and hides Reply", () => {
    const { container } = render(
      <CommentCard {...baseProps} viewerId={baseProps.authorId} />,
    );
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(
      container.querySelector('[data-surface-layout="comment"]')?.className,
    ).not.toContain("bg-primary/5");
    expect(
      screen.queryByRole("button", { name: "Reply" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /More actions for Alice/ }),
    ).toBeInTheDocument();
  });

  it("keeps the Author badge and omits You when the viewer wrote the post", () => {
    render(
      <CommentCard {...baseProps} viewerId={baseProps.authorId} isPostAuthor />,
    );
    expect(screen.getByText("Author")).toBeInTheDocument();
    expect(screen.queryByText("You")).not.toBeInTheDocument();
  });

  it("offers a reply action for a live comment", () => {
    render(<CommentCard {...baseProps} onReply={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Reply" })).toBeInTheDocument();
  });

  it("links the timestamp to the focused comment page on the article surface", () => {
    const { container } = render(<CommentCard {...baseProps} showPermalink />);
    expect(
      container.querySelector('a[href="/blog/post-1/comments/comment-1"]'),
    ).toBeInTheDocument();
  });

  it("renders a plain timestamp on the focused page", () => {
    const { container } = render(<CommentCard {...baseProps} />);
    expect(
      container.querySelector('a[href="/blog/post-1/comments/comment-1"]'),
    ).toBeNull();
  });

  it("offers Copy link to every viewer and Edit/Delete only to the owner", async () => {
    render(<CommentCard {...baseProps} viewerId={baseProps.authorId} />);
    await openMore();
    expect(
      screen.getByRole("menuitem", { name: "Copy link" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Delete" }),
    ).toBeInTheDocument();
  });

  it("hides owner actions from other viewers", async () => {
    render(<CommentCard {...baseProps} viewerId="other" />);
    await openMore();
    expect(
      screen.getByRole("menuitem", { name: "Copy link" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Delete" })).toBeNull();
  });

  it("offers a link to start from the selected comment", async () => {
    render(<CommentCard {...baseProps} />);
    await openMore();
    expect(
      screen.getByRole("menuitem", { name: "Start from here" }),
    ).toHaveAttribute("href", "/blog/post-1/comments/comment-1");
  });

  it("omits Copy link when the post context is unavailable", async () => {
    render(<CommentCard {...baseProps} postId={undefined} />);
    await openMore();
    expect(screen.queryByRole("menuitem", { name: "Copy link" })).toBeNull();
  });

  it("copies the comment link from More", async () => {
    vi.mocked(copyText).mockResolvedValue(undefined);
    render(<CommentCard {...baseProps} />);
    await openMore();
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy link" }));
    expect(copyText).toHaveBeenCalledWith(
      expect.stringContaining("/blog/post-1/comments/comment-1"),
    );
    expect(toast.success).toHaveBeenCalledWith("Link copied");
  });

  it("shows an accurate error when copying the comment link fails", async () => {
    vi.mocked(copyText).mockRejectedValue(new Error("Clipboard unavailable"));
    render(<CommentCard {...baseProps} />);
    await openMore();
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy link" }));
    expect(toast.error).toHaveBeenCalledWith("Couldn't copy the link.");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("hides the author and actions on a deleted comment", () => {
    render(<CommentCard {...baseProps} deletedAt={1} onReply={vi.fn()} />);
    expect(screen.getByText("This comment was deleted")).toBeInTheDocument();
    expect(screen.queryByText("Alice")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("asks for confirmation before deleting", async () => {
    const user = userEvent.setup();
    render(<CommentCard {...baseProps} viewerId={baseProps.authorId} />);
    await openMore();
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(
      screen.getByRole("alertdialog", { name: "Delete comment?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });
});
