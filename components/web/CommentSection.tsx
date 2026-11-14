/**
 * Client component that renders a paginated comment thread and submission form
 * for a blog post. Uses Convex usePaginatedQuery for "Load More" support.
 * Handles form validation via Zod, Convex mutations, and UI transition states.
 */

"use client";
import { Loader2, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "../ui/button";
import { useParams, useRouter } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";
import { useConvexAuth, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CommentComposer } from "./CommentComposer";
import { CommentCard } from "./CommentCard";
import type { FunctionReturnType } from "convex/server";

import {
  positionNotificationDestination,
  finishMissingNotificationTarget,
} from "@/lib/notification-navigation";

interface CommentSectionProps {
  initialTotalCount: number;
  fullPage?: boolean;
}

type Comment = FunctionReturnType<
  typeof api.comments.getCommentsByPostId
>["page"][number];

export function ReplyList({
  postId,
  rootId,
  viewerId,
  showPermalink = false,
}: {
  postId: Id<"posts">;
  rootId: Id<"comments">;
  viewerId?: string;
  showPermalink?: boolean;
}) {
  const router = useRouter();
  const { isLoading: isAuthLoading } = useConvexAuth();
  const { results, status, loadMore } = usePaginatedQuery(
    api.comments.getReplies,
    isAuthLoading ? "skip" : { postId, rootId },
    { initialNumItems: 20 },
  );
  const [replyToId, setReplyToId] = useState<Id<"comments"> | undefined>();
  const selectedReply = results.find((reply) => reply._id === replyToId);
  return (
    <div className="ml-12 space-y-1 max-sm:ml-6">
      <p role="status" className="sr-only">
        {status === "LoadingFirstPage" || status === "LoadingMore"
          ? "Loading replies..."
          : ""}
      </p>
      <ol className="space-y-1">
        {results.map((reply) => (
          <li key={reply._id}>
            <CommentCard
              {...reply}
              commentId={reply._id}
              viewerId={viewerId}
              showPermalink={showPermalink}
              compact
              onReply={() => setReplyToId(reply._id)}
            />
          </li>
        ))}
      </ol>
      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <Button
          variant="ghost"
          disabled={status !== "CanLoadMore"}
          className="density-target type-supporting text-primary hover:bg-transparent hover:underline"
          onClick={() => {
            if (status === "CanLoadMore") loadMore(20);
          }}
        >
          {status === "LoadingMore"
            ? "Loading more replies..."
            : "Show more replies"}
        </Button>
      )}
      {replyToId && (
        <CommentComposer
          postId={postId}
          replyToId={replyToId}
          replyToName={selectedReply?.authorName}
          replyTargetKind="reply"
          replyUnavailable={
            !selectedReply || selectedReply.deletedAt !== undefined
          }
          focusOnMount
          onCancelReply={() => {
            const target = replyToId;
            setReplyToId(undefined);
            if (target) document.getElementById(`comment-${target}`)?.focus();
          }}
          onSubmitted={(id) => {
            setReplyToId(undefined);
            router.push(`/blog/${postId}/comments/${id}`);
          }}
        />
      )}
    </div>
  );
}

function CommentThread({
  comment,
  postId,
  viewerId,
  showPermalink = false,
}: {
  comment: Comment;
  postId: Id<"posts">;
  viewerId?: string;
  showPermalink?: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [replying, setReplying] = useState(false);
  const count = comment.replyCount ?? 0;
  return (
    <div>
      <CommentCard
        {...comment}
        commentId={comment._id}
        viewerId={viewerId}
        showPermalink={showPermalink}
        onReply={() => setReplying(true)}
      />
      {count > 0 && (
        <Button
          variant="ghost"
          className="density-target ml-12 px-0 type-supporting text-primary hover:bg-transparent hover:underline aria-expanded:bg-transparent aria-expanded:text-primary"
          aria-expanded={expanded}
          aria-controls={expanded ? `replies-${comment._id}` : undefined}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? `Hide ${count} ${count === 1 ? "reply" : "replies"}`
            : `Show ${count} ${count === 1 ? "reply" : "replies"}`}
        </Button>
      )}
      {expanded && (
        <div id={`replies-${comment._id}`}>
          <ReplyList
            postId={postId}
            rootId={comment._id}
            viewerId={viewerId}
            showPermalink={showPermalink}
          />
        </div>
      )}
      {replying && (
        <CommentComposer
          postId={postId}
          replyToId={comment._id}
          replyToName={comment.authorName}
          replyTargetKind="root"
          replyUnavailable={comment.deletedAt !== undefined}
          focusOnMount
          onCancelReply={() => {
            setReplying(false);
            document.getElementById(`comment-${comment._id}`)?.focus();
          }}
          onSubmitted={(id) => {
            setReplying(false);
            setExpanded(true);
            router.push(`/blog/${postId}/comments/${id}`);
          }}
        />
      )}
    </div>
  );
}

/**
 * Renders the comment section for a single post, including the paginated list
 * of existing comments and a form to submit new ones.
 *
 * @param props - `CommentSectionProps`: initial total count for SSR.
 * @returns JSX.Element: the open conversation section with composer and list.
 */
export function CommentSection({
  initialTotalCount,
  fullPage = false,
}: CommentSectionProps) {
  const params = useParams<{ postId: Id<"posts"> }>();
  const router = useRouter();
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const viewer = useQuery(
    api.comments.getViewerId,
    !isAuthLoading && isAuthenticated ? {} : "skip",
  );
  const postId = params?.postId;
  const queryArgs = isAuthLoading || !postId ? "skip" : { postId };

  // Convex paginated query for comments. Ordered newest-first.
  const {
    results: comments,
    status,
    isLoading,
    loadMore,
  } = usePaginatedQuery(api.comments.getCommentsByPostId, queryArgs, {
    initialNumItems: 20,
  });

  const [targetCommentId, setTargetCommentId] = useState<string | null>(null);
  const [targetCommentLikes, setTargetCommentLikes] = useState(false);
  const landedCommentRef = useRef<string | null>(null);

  useEffect(() => {
    const readCommentAnchor = () => {
      landedCommentRef.current = null;
      const match = /^#comment-([a-z0-9]+)(-likes)?$/.exec(
        window.location.hash,
      );
      if (match && postId) {
        router.replace(
          `/blog/${postId}/comments/${match[1]}${match[2] ? `#comment-${match[1]}-likes` : ""}`,
        );
        return;
      }
      const postLikes = window.location.hash === "#post-likes";
      setTargetCommentId(match?.[1] ?? (postLikes ? "post-likes" : null));
      setTargetCommentLikes(Boolean(match?.[2]) || postLikes);
    };
    readCommentAnchor();
    window.addEventListener("hashchange", readCommentAnchor);
    window.addEventListener(
      "notification-destination-ready",
      readCommentAnchor,
    );
    return () => {
      window.removeEventListener("hashchange", readCommentAnchor);
      window.removeEventListener(
        "notification-destination-ready",
        readCommentAnchor,
      );
    };
  }, [postId, router]);

  useLayoutEffect(() => {
    if (!targetCommentId || !postId) return;
    const destination = `${postId}:${targetCommentId}:${targetCommentLikes}`;
    if (landedCommentRef.current === destination) return;
    if (positionNotificationDestination(new URL(window.location.href))) {
      landedCommentRef.current = destination;
    } else if (!isLoading && !isAuthLoading && status === "CanLoadMore") {
      loadMore(20);
    } else if (!isLoading && !isAuthLoading && status === "Exhausted") {
      finishMissingNotificationTarget();
      landedCommentRef.current = destination;
    }
  }, [
    comments,
    isLoading,
    isAuthLoading,
    loadMore,
    postId,
    status,
    targetCommentId,
    targetCommentLikes,
  ]);

  // Fetch the post client-side so commentCount updates reactively when
  // new comments are added via the mutation above.
  const post = useQuery(api.posts.getPostById, queryArgs);
  const totalCount = post?.commentCount ?? initialTotalCount;

  const canLoadMore = status === "CanLoadMore";
  const isLoadingMore = status === "LoadingMore";

  return (
    <section
      id="comments"
      className={
        fullPage
          ? "scroll-mt-24 space-y-6"
          : "scroll-mt-24 space-y-6 border-t border-border pt-8"
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
        <h2 className="type-section-title">Conversation</h2>
        {fullPage ? (
          <p
            className="type-supporting text-muted-foreground"
            aria-live="polite"
          >
            {`${totalCount} ${totalCount === 1 ? "comment" : "comments"}`}
          </p>
        ) : (
          <Link
            href={`/blog/${postId}/comments`}
            className="inline-flex items-center gap-2 type-supporting text-primary hover:underline"
          >
            <MessageCircle aria-hidden="true" className="size-4" />
            {`${totalCount} ${totalCount === 1 ? "comment" : "comments"}`}
          </Link>
        )}
      </div>
      <CommentComposer
        postId={postId}
        onSubmitted={(id) => router.push(`/blog/${postId}/comments/${id}`)}
      />
      <div>
        {isLoading && comments.length === 0 ? (
          <p role="status" className="text-muted-foreground type-supporting">
            Loading conversation...
          </p>
        ) : comments.length === 0 ? (
          <p className="text-muted-foreground type-supporting">
            No comments yet. Start the conversation.
          </p>
        ) : (
          <ol className="comment-threads divide-y divide-border/60">
            {comments.map((comment) => (
              <li key={comment._id} className="py-2 first:pt-0 last:pb-0">
                <CommentThread
                  comment={comment}
                  postId={postId!}
                  viewerId={viewer ?? undefined}
                  showPermalink
                />
              </li>
            ))}
          </ol>
        )}
      </div>

      {(canLoadMore || isLoadingMore) && (
        <Button
          variant="ghost"
          onClick={() => {
            if (canLoadMore) loadMore(20);
          }}
          disabled={isLoadingMore}
          className="density-target w-full"
        >
          {isLoadingMore ? (
            <span role="status" className="flex items-center">
              <Loader2 className="animate-spin size-4" />
              <span className="ml-2">Loading more comments...</span>
            </span>
          ) : (
            <span>Show more comments</span>
          )}
        </Button>
      )}
    </section>
  );
}
