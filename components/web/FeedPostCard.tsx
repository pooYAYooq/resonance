"use client";

import Link from "next/link";
import type { Id } from "@/convex/_generated/dataModel";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CoverImage } from "./CoverImage";
import { PostAuthorLine } from "./PostAuthorLine";
import { PostCardCover } from "./PostCardCover";
import { PostEngagement } from "./PostEngagement";
import { PostTags } from "./PostTags";

type FeedPostCardProps = {
  postId: Id<"posts">;
  title: string;
  imageUrl?: string | null;
  commentCount: number;
  likeCount: number;
  isLiked: boolean;
  isBookmarked: boolean;
  publishedAt: number;
  authorId: string;
  authorName: string | null;
  authorUsername: string | null;
  authorAvatarUrl?: string | null;
  tags?: string[];
  now: number;
};

export function FeedPostCard({
  postId,
  title,
  imageUrl,
  commentCount,
  likeCount,
  isLiked,
  isBookmarked,
  publishedAt,
  authorId,
  authorName,
  authorUsername,
  authorAvatarUrl,
  tags,
  now,
}: FeedPostCardProps) {
  const postHref = `/blog/${postId}`;

  return (
    <Card
      data-surface-layout="feed"
      className={cn(
        "surface-card gap-0 overflow-hidden rounded-sm p-0 transition-colors motion-safe:transition-all max-md:rounded-none max-md:bg-transparent max-md:shadow-none max-md:ring-0 md:motion-safe:hover:-translate-y-0.5 md:hover:bg-muted/50",
        "lg:grid lg:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
      )}
    >
      <PostCardCover
        testId="post-card-cover"
        ratio="3/2"
        className="rounded-t-sm max-md:rounded-none lg:aspect-auto lg:rounded-l-sm lg:rounded-tr-none"
      >
        <CoverImage
          src={imageUrl}
          alt={title}
          sizes="(min-width: 1024px) 30vw, 100vw"
          className="object-cover"
        />
      </PostCardCover>
      <div className="flex flex-col gap-card-stack p-card">
        <PostAuthorLine
          authorId={authorId}
          authorName={authorName}
          authorUsername={authorUsername}
          authorAvatarUrl={authorAvatarUrl}
          date={publishedAt}
          dateMode="relative"
          now={now}
        />
        <Link href={postHref}>
          <h2
            className={cn(
              "type-card-title line-clamp-2 break-words hover:underline hover:decoration-primary",
            )}
          >
            {title}
          </h2>
        </Link>
        <PostTags tags={tags ?? []} />
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
          <PostEngagement
            postId={postId}
            postTitle={title}
            commentCount={commentCount}
            likeCount={likeCount}
            isLiked={isLiked}
            isBookmarked={isBookmarked}
          />
          <Link
            href={postHref}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "density-target shrink-0",
            )}
          >
            Read
          </Link>
        </div>
      </div>
    </Card>
  );
}
