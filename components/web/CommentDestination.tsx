"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "../ui/button";
import { CommentCard } from "./CommentCard";
import { ConversationPostHeader } from "./ConversationPostHeader";
import { CommentComposer } from "./CommentComposer";
import { ReplyList } from "./CommentSection";
import { positionNotificationDestination } from "@/lib/notification-navigation";
import { copyText } from "@/lib/clipboard";
import type { Id } from "@/convex/_generated/dataModel";

type Destination = FunctionReturnType<
  typeof api.comments.getCommentDestination
>;
type Comment = NonNullable<Destination>["nearby"][number];

function ReplyWindow({
  postId,
  rootId,
  anchorId,
  direction,
  viewerId,
  onReply,
}: {
  postId: Id<"posts">;
  rootId: Id<"comments">;
  anchorId: Id<"comments">;
  direction: "before" | "after";
  viewerId?: string;
  onReply: (comment: Comment) => void;
}) {
  const [open, setOpen] = useState(false);
  const { isLoading: isAuthLoading } = useConvexAuth();
  const result = useQuery(
    api.comments.getReplyWindow,
    open && !isAuthLoading ? { postId, rootId, anchorId, direction } : "skip",
  );
  const control = (
    <button
      type="button"
      className="density-target type-supporting text-primary hover:underline"
      aria-disabled={open}
      onClick={() => {
        if (!open) setOpen(true);
      }}
    >
      {!open
        ? direction === "before"
          ? "Show earlier replies"
          : "Show later replies"
        : !result
          ? "Loading replies..."
          : direction === "before"
            ? "Earlier replies"
            : "Later replies"}
    </button>
  );
  const boundary =
    direction === "before" ? result?.page[0] : result?.page.at(-1);
  const more = result?.hasMore && boundary && (
    <ReplyWindow
      postId={postId}
      rootId={rootId}
      anchorId={boundary._id}
      direction={direction}
      viewerId={viewerId}
      onReply={onReply}
    />
  );
  return (
    <div className="space-y-3">
      {control}
      {open && !result && (
        <span role="status" className="sr-only">
          Loading replies...
        </span>
      )}
      {direction === "before" && more}
      <ol className="space-y-3">
        {result?.page.map((comment) => (
          <li key={comment._id}>
            <CommentCard
              {...comment}
              commentId={comment._id}
              viewerId={viewerId}
              compact
              onReply={() => onReply(comment)}
            />
          </li>
        ))}
      </ol>
      {direction === "after" && more}
    </div>
  );
}

/** Server data makes the selected comment part of the first destination render. */
export function CommentDestination({
  postId,
  commentId,
  initialData,
}: {
  postId: string;
  commentId: string;
  initialData: Destination;
}) {
  const router = useRouter();
  const [selection, setSelection] = useState<{
    source: string;
    target: Id<"comments">;
  } | null>(null);
  const replyTargetId =
    selection?.source === commentId ? selection.target : null;
  const selectReplyTarget = (target: Id<"comments">) =>
    setSelection({ source: commentId, target });
  const composerRef = useRef<HTMLDivElement>(null);
  const positionedHash = useRef<string | null>(null);
  const { isLoading, isAuthenticated } = useConvexAuth();
  const viewer = useQuery(
    api.comments.getViewerId,
    !isLoading && isAuthenticated ? {} : "skip",
  );
  const live = useQuery(
    api.comments.getCommentDestination,
    isLoading ? "skip" : { postId, commentId },
  );
  const data = live === undefined ? initialData : live;
  const targetData = useQuery(
    api.comments.getCommentDestination,
    !isLoading && replyTargetId ? { postId, commentId: replyTargetId } : "skip",
  );
  const focusTarget =
    replyTargetId &&
    targetData?.comment &&
    targetData.comment.deletedAt === undefined
      ? targetData.comment._id
      : null;
  useEffect(() => {
    if (focusTarget)
      composerRef.current
        ?.querySelector<HTMLTextAreaElement>("textarea")
        ?.focus();
  }, [focusTarget]);
  useEffect(() => {
    if (
      positionedHash.current !== commentId &&
      window.location.hash === `#comment-${commentId}-likes`
    ) {
      positionedHash.current = commentId;
      positionNotificationDestination(new URL(window.location.href));
    }
  }, [commentId, data]);
  const destination = `/blog/${postId}/comments/${commentId}`;
  if (!data)
    return (
      <section
        data-notification-destination={destination}
        className="mx-auto w-full max-w-175 py-6"
      >
        <h1 tabIndex={-1} data-destination-heading className="type-page-title">
          Post unavailable
        </h1>
        <p className="mt-3 type-body text-muted-foreground">
          This post may have been removed or is no longer published.
        </p>
        <Link
          href="/blog"
          className="mt-4 inline-block type-control underline underline-offset-4"
        >
          Discover posts
        </Link>
      </section>
    );
  async function copyDestinationLink() {
    const url = `${window.location.origin}${destination}`;
    try {
      await copyText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  }

  const renderComment = (
    comment: Comment,
    options: { selected?: boolean; compact?: boolean } = {},
  ) => {
    return (
      <CommentCard
        key={comment._id}
        {...comment}
        commentId={comment._id}
        viewerId={viewer ?? undefined}
        compact={options.compact}
        selectedLabel={
          options.selected
            ? comment.rootId
              ? "Viewing this reply"
              : "Viewing this comment"
            : undefined
        }
        onReply={() => selectReplyTarget(comment._id)}
      />
    );
  };

  const selectedComment = data.comment;
  const rootContext =
    data.root ??
    (selectedComment && !selectedComment.rootId ? selectedComment : null);
  const header = (
    <>
      <ConversationPostHeader post={data.post} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <h2
          tabIndex={-1}
          data-destination-heading
          className="type-section-title"
        >
          Conversation
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="density-target text-muted-foreground"
          onClick={() => void copyDestinationLink()}
        >
          Copy link
        </Button>
      </div>
    </>
  );

  if (!selectedComment || selectedComment.deletedAt !== undefined) {
    return (
      <section
        data-notification-destination={destination}
        className="mx-auto w-full max-w-175 space-y-6 py-6"
      >
        {header}
        <div className="space-y-3">
          <p className="type-body text-muted-foreground">
            This comment is no longer available.
          </p>
          <div className="flex flex-wrap gap-4 type-supporting">
            <Link
              href={`/blog/${data.post.id}`}
              className="underline underline-offset-4"
            >
              Back to post
            </Link>
            <Link
              href={`/blog/${data.post.id}/comments`}
              className="underline underline-offset-4"
            >
              View the full conversation
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const selectedIsOwn =
    viewer !== undefined && selectedComment.authorId === viewer;
  const clickedTarget = replyTargetId ? targetData?.comment : undefined;
  const composerTarget: {
    comment: Comment;
    kind: "root" | "reply";
  } | null = replyTargetId
    ? clickedTarget
      ? {
          comment: clickedTarget,
          kind: clickedTarget.rootId ? "reply" : "root",
        }
      : null
    : selectedIsOwn
      ? rootContext
        ? { comment: rootContext, kind: "root" }
        : null
      : {
          comment: selectedComment,
          kind: selectedComment.rootId ? "reply" : "root",
        };

  return (
    <section
      data-notification-destination={destination}
      className="mx-auto w-full max-w-175 space-y-6 py-6"
    >
      {header}
      <section aria-label="Conversation" className="space-y-1">
        {data.root ? (
          <>
            {renderComment(data.root)}
            <div className="ml-12 space-y-1 max-sm:ml-6">
              {data.hasEarlierReplies && (
                <ReplyWindow
                  postId={data.post.id}
                  rootId={data.root._id}
                  anchorId={data.nearby[0]?._id ?? selectedComment._id}
                  direction="before"
                  viewerId={viewer ?? undefined}
                  onReply={(comment) => selectReplyTarget(comment._id)}
                />
              )}
              <ol className="space-y-1">
                {data.nearby.slice(0, data.olderCount).map((comment) => (
                  <li key={comment._id}>
                    {renderComment(comment, { compact: true })}
                  </li>
                ))}
                <li>
                  {renderComment(selectedComment, {
                    selected: true,
                    compact: true,
                  })}
                </li>
                {data.nearby.slice(data.olderCount).map((comment) => (
                  <li key={comment._id}>
                    {renderComment(comment, { compact: true })}
                  </li>
                ))}
              </ol>
              {data.hasLaterReplies && (
                <ReplyWindow
                  postId={data.post.id}
                  rootId={data.root._id}
                  anchorId={data.nearby.at(-1)?._id ?? selectedComment._id}
                  direction="after"
                  viewerId={viewer ?? undefined}
                  onReply={(comment) => selectReplyTarget(comment._id)}
                />
              )}
            </div>
          </>
        ) : (
          <>
            {renderComment(selectedComment, { selected: true })}
            {(selectedComment.replyCount ?? 0) > 0 && (
              <ReplyList
                postId={data.post.id}
                rootId={selectedComment._id}
                viewerId={viewer ?? undefined}
              />
            )}
          </>
        )}
      </section>
      <div ref={composerRef} className="border-t border-border pt-5">
        {replyTargetId && targetData !== undefined && !clickedTarget && (
          <div
            role="status"
            className="space-y-2 type-supporting text-muted-foreground"
          >
            <p>This comment is no longer available for replies.</p>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSelection(null)}
            >
              Cancel
            </Button>
          </div>
        )}
        {(!replyTargetId || targetData !== undefined) && composerTarget && (
          <CommentComposer
            postId={data.post.id}
            replyToId={composerTarget.comment._id}
            replyToName={composerTarget.comment.authorName}
            replyTargetKind={composerTarget.kind}
            replyUnavailable={composerTarget.comment.deletedAt !== undefined}
            onCancelReply={replyTargetId ? () => setSelection(null) : undefined}
            onSubmitted={(id) =>
              router.push(`/blog/${data.post.id}/comments/${id}`)
            }
          />
        )}
      </div>
      <Link
        href={`/blog/${data.post.id}/comments`}
        className="inline-block type-supporting text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
      >
        View the full conversation
      </Link>
    </section>
  );
}
