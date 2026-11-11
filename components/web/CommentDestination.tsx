"use client";

import Link from "next/link";
import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CommentCard } from "./CommentCard";
import { CommentComposer } from "./CommentComposer";

type Destination = FunctionReturnType<
  typeof api.comments.getCommentDestination
>;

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
  const { isLoading } = useConvexAuth();
  const live = useQuery(
    api.comments.getCommentDestination,
    isLoading ? "skip" : { postId, commentId },
  );
  const data = live === undefined ? initialData : live;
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
  const renderComment = (
    comment: NonNullable<Destination>["nearby"][number],
  ) => <CommentCard key={comment._id} {...comment} commentId={comment._id} />;
  return (
    <section
      data-notification-destination={destination}
      className="mx-auto w-full max-w-175 space-y-6 py-6"
    >
      <header className="space-y-2 border-b pb-4">
        <p className="type-supporting text-muted-foreground">Conversation on</p>
        <h1 className="line-clamp-2 font-serif text-2xl font-semibold">
          {data.post.title}
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-2 type-supporting">
          <span className="text-muted-foreground">
            By {data.post.authorName}
          </span>
          <Link
            href={`/blog/${data.post.id}`}
            className="underline underline-offset-4"
          >
            Read full post
          </Link>
        </div>
      </header>
      <section aria-label="Comment" className="space-y-3">
        <h2
          tabIndex={-1}
          data-destination-heading
          className="type-section-title"
        >
          Comment
        </h2>
        {data.comment ? (
          renderComment(data.comment)
        ) : (
          <p role="status" className="text-muted-foreground">
            This comment is no longer available.
          </p>
        )}
      </section>
      <CommentComposer postId={data.post.id} />
      {data.nearby.length > 0 && (
        <section aria-label="Nearby comments" className="space-y-3">
          <h2 className="type-section-title">Nearby comments</h2>
          {data.nearby.map(renderComment)}
        </section>
      )}
      <Link
        href={`/blog/${data.post.id}#comments`}
        className="inline-block type-control underline underline-offset-4"
      >
        View all comments
      </Link>
    </section>
  );
}
