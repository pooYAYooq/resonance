import { beforeEach, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
const { auth, create, push, viewer, profile } = vi.hoisted(() => ({
  auth: vi.fn(),
  create: vi.fn(),
  push: vi.fn(),
  viewer: vi.fn(),
  profile: vi.fn(),
}));
const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock("convex/react", () => ({
  useConvexAuth: () => auth(),
  useMutation: () => create,
  useQuery: (query: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(query) === "users:getCurrentUser"
        ? profile()
        : viewer(),
}));
vi.mock("./UserAvatar", () => ({
  UserAvatar: ({ avatarUrl }: { avatarUrl?: string | null }) => (
    <span
      data-testid="composer-avatar"
      data-avatar-url={avatarUrl ?? "fallback"}
    />
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: errorToast } }));
import { CommentComposer } from "./CommentComposer";
import { writeCommentDraft } from "@/lib/comment-draft";
const postId = "post-1" as Id<"posts">;
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  auth.mockReturnValue({ isAuthenticated: true, isLoading: false });
  viewer.mockReturnValue("user-1");
  profile.mockReturnValue({
    userId: "user-1",
    avatarUrl: "https://example.com/profile.png",
  });
  create.mockResolvedValue("comment-1");
});

it("restores an unsent draft after the composer remounts", async () => {
  const user = userEvent.setup();
  const view = render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "Unsent thought",
  );
  view.unmount();
  render(<CommentComposer postId={postId} />);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
      "Unsent thought",
    ),
  );
});
it("preserves a signed-out draft after sign-in", async () => {
  auth.mockReturnValue({ isAuthenticated: false, isLoading: false });
  const user = userEvent.setup();
  const view = render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "A thought before sign-in",
  );
  view.unmount();
  auth.mockReturnValue({ isAuthenticated: true, isLoading: false });
  render(<CommentComposer postId={postId} />);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
      "A thought before sign-in",
    ),
  );
  expect(create).not.toHaveBeenCalled();
});
it("keeps the draft copyable when the reply target disappears", () => {
  writeCommentDraft(
    sessionStorage,
    "user-1:post-1",
    "comment-2",
    "Keep this draft",
  );
  render(
    <CommentComposer
      postId={postId}
      replyToId={"comment-2" as Id<"comments">}
      replyUnavailable
    />,
  );
  expect(screen.getByRole("textbox", { name: "Reply" })).toHaveValue(
    "Keep this draft",
  );
  expect(screen.getByRole("button", { name: "Post reply" })).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent(
    "This comment was deleted. Your draft is still saved.",
  );
});
it("preserves both signed-in and signed-out drafts when they conflict", async () => {
  writeCommentDraft(
    sessionStorage,
    "user-1:post-1",
    undefined,
    "Existing draft",
  );
  writeCommentDraft(
    sessionStorage,
    "anonymous:post-1",
    undefined,
    "Anonymous draft",
  );
  const user = userEvent.setup();
  render(<CommentComposer postId={postId} />);
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "Existing draft",
  );
  await user.click(screen.getByRole("button", { name: "Use this draft" }));
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "Anonymous draft",
  );
  await user.click(screen.getByRole("button", { name: "Use this draft" }));
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "Existing draft",
  );
});
it("does not transfer an unmerged anonymous draft to a different account", async () => {
  writeCommentDraft(
    sessionStorage,
    "user-1:post-1",
    undefined,
    "Existing draft",
  );
  writeCommentDraft(
    sessionStorage,
    "user-1:post-1",
    "alternate:root",
    "Older draft",
  );
  writeCommentDraft(
    sessionStorage,
    "anonymous:post-1",
    undefined,
    "Private signed-out draft",
  );
  const view = render(<CommentComposer postId={postId} />);
  view.unmount();
  viewer.mockReturnValue("user-2");
  render(<CommentComposer postId={postId} />);
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "",
  );
  expect(
    screen.queryByText(/Private signed-out draft/),
  ).not.toBeInTheDocument();
});
it("does not expose another account's draft after switching accounts", async () => {
  const user = userEvent.setup();
  const view = render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "Private draft",
  );
  view.unmount();
  viewer.mockReturnValue("user-2");
  const other = render(<CommentComposer postId={postId} />);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
      "",
    ),
  );
  other.unmount();
  viewer.mockReturnValue("user-1");
  render(<CommentComposer postId={postId} />);
  await waitFor(() =>
    expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
      "",
    ),
  );
});
it("hides the previous account's draft while the next viewer resolves", async () => {
  const user = userEvent.setup();
  const view = render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "Private draft",
  );
  viewer.mockReturnValue(undefined);
  view.rerender(<CommentComposer postId={postId} />);
  expect(screen.queryByPlaceholderText("Join the conversation...")).toBeNull();
  viewer.mockReturnValue("user-2");
  view.rerender(<CommentComposer postId={postId} />);
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "",
  );
});
it("hydrates safely when authentication resolves between SSR and hydration", async () => {
  auth.mockReturnValue({ isAuthenticated: false, isLoading: false });
  const host = document.createElement("div");
  host.innerHTML = renderToString(<CommentComposer postId={postId} />);
  document.body.append(host);
  auth.mockReturnValue({ isAuthenticated: true, isLoading: false });
  const onRecoverableError = vi.fn();
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(host, <CommentComposer postId={postId} />, {
      onRecoverableError,
    });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(host.querySelector("form")).not.toBeNull();
  await act(async () => root.unmount());
  host.remove();
});
it("submits a post-level reply through the shared mutation and clears it", async () => {
  const user = userEvent.setup();
  render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "A helpful reply",
  );
  await user.click(screen.getByRole("button", { name: "Post comment" }));
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({ postId, body: "A helpful reply" }),
  );
  await waitFor(() =>
    expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
      "",
    ),
  );
});

it("submits a reply to its selected comment with Ctrl+Enter", async () => {
  const user = userEvent.setup();
  const replyToId = "comment-2" as Id<"comments">;
  render(<CommentComposer postId={postId} replyToId={replyToId} />);
  const textarea = screen.getByPlaceholderText("Write a reply...");
  await user.type(textarea, "A direct reply");
  expect(screen.getByText(/1000/)).toBeInTheDocument();
  await user.keyboard("{Control>}{Enter}{/Control}");
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({
      postId,
      replyToId,
      body: "A direct reply",
    }),
  );
});

it("associates the reply field with its target label", () => {
  render(
    <CommentComposer
      postId={postId}
      replyToId={"comment-2" as Id<"comments">}
      replyToName="Ada"
    />,
  );
  expect(screen.getByRole("textbox", { name: "Reply" })).toBeInTheDocument();
  expect(screen.getByText("Replying to Ada")).toBeInTheDocument();
});

it("retains the draft and presents an actionable server error", async () => {
  const user = userEvent.setup();
  create.mockRejectedValueOnce(
    new Error("You are commenting too quickly. Try again in 10 seconds."),
  );
  render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "A helpful comment",
  );
  await user.click(screen.getByRole("button", { name: "Post comment" }));
  await waitFor(() =>
    expect(errorToast).toHaveBeenCalledWith(
      "You are commenting too quickly. Try again in 10 seconds.",
    ),
  );
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "A helpful comment",
  );
});
it("prevents edits while a submission is pending", async () => {
  const user = userEvent.setup();
  let finish!: (id: string) => void;
  create.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "A message",
  );
  await user.click(screen.getByRole("button", { name: "Post comment" }));
  expect(
    screen.getByPlaceholderText("Join the conversation..."),
  ).toBeDisabled();
  await act(async () => finish("comment-1"));
});
it("prevents switching saved drafts while a submission is pending", async () => {
  writeCommentDraft(sessionStorage, "user-1:post-1", undefined, "First draft");
  writeCommentDraft(
    sessionStorage,
    "anonymous:post-1",
    undefined,
    "Other draft",
  );
  let finish!: (id: string) => void;
  create.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const user = userEvent.setup();
  render(<CommentComposer postId={postId} />);
  await user.click(screen.getByRole("button", { name: "Post comment" }));
  expect(screen.getByRole("button", { name: "Use this draft" })).toBeDisabled();
  await act(async () => finish("comment-1"));
});
it("does not erase a newer draft after an earlier submission resolves", async () => {
  const user = userEvent.setup();
  let finish!: (id: string) => void;
  create.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const first = render(<CommentComposer postId={postId} />);
  await user.type(
    screen.getByPlaceholderText("Join the conversation..."),
    "First draft",
  );
  await user.click(screen.getByRole("button", { name: "Post comment" }));
  first.unmount();
  const second = render(<CommentComposer postId={postId} />);
  const input = screen.getByPlaceholderText("Join the conversation...");
  await user.clear(input);
  await user.type(input, "Newer draft");
  await act(async () => finish("comment-1"));
  second.unmount();
  render(<CommentComposer postId={postId} />);
  expect(screen.getByPlaceholderText("Join the conversation...")).toHaveValue(
    "Newer draft",
  );
});

it("uses the signed-in profile image in the composer and falls back when absent", () => {
  const view = render(<CommentComposer postId={postId} />);
  expect(screen.getByTestId("composer-avatar")).toHaveAttribute(
    "data-avatar-url",
    "https://example.com/profile.png",
  );
  profile.mockReturnValue({ userId: "user-1", avatarUrl: null });
  view.rerender(<CommentComposer postId={postId} />);
  expect(screen.getByTestId("composer-avatar")).toHaveAttribute(
    "data-avatar-url",
    "fallback",
  );
});
