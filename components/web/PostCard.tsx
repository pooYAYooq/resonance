/**
 * Shared blog post card used by the blog listing, the landing page's
 * `RecentPostsSection`, and the public profile page. Renders a cover
 * image, an author row that links to the author's profile, the post
 * title, a body excerpt, the comment count, a live like button, and
 * a "Read More" link to the post detail page.
 *
 * This component is a Server Component. It does not subscribe to Convex
 * queries directly. It renders two client components: `LikeButton`
 * (mutation-only; like state comes from server-rendered props) and
 * `BookmarkButton` (uses server-hydrated initial state and reconciles its
 * private live bookmark query after authentication resolves). Parents are
 * responsible for fetching post data and passing hydrated fields as props.
 */

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import type { ReactNode } from "react";
import { UserAvatar } from "./UserAvatar";
import { LikeButton } from "./LikeButton";
import { BookmarkButton } from "./BookmarkButton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import type { Id } from "@/convex/_generated/dataModel";
import { TagPill } from "./TagPill";
import { CoverImage } from "./CoverImage";
import { extractPlainText, parsePostBody } from "@/lib/post-content";
import { buildProfilePath } from "@/lib/username";

interface PostCardProps {
  /** Convex document ID of the post; used to build the detail page link. */
  postId: Id<"posts">;
  /** Post title rendered as a clickable heading. */
  title: string;
  /** Full post body. The card displays a `line-clamp-3` excerpt. */
  body: string;
  /** Server-resolved image URL. Without one, the blank fallback renders. */
  imageUrl?: string | null;
  /** Pre-computed comment count to display in the footer. */
  commentCount: number;
  /** Pre-computed like count to display in the footer. */
  likeCount: number;
  /** Whether the current user has liked this post. */
  isLiked: boolean;
  /** Whether the current user has bookmarked this post. */
  isBookmarked: boolean;
  /** Unix timestamp (ms) of when the post was created. */
  createdAt: number;
  /** Better Auth user ID of the post's author. */
  authorId: string;
  /** Display name of the author. May be `null` if no `users` record exists. */
  authorName: string | null;
  /**
   * Current username whose lowercase address the author label links to.
   * `null` when the author has no username; then the label renders plain.
   */
  authorUsername: string | null;
  /**
   * Optional OAuth-provided avatar URL. When `null` or `undefined`,
   * `UserAvatar` falls back to a DiceBear-generated image.
   */
  authorAvatarUrl?: string | null;
  /** Stored or normalized display tags. */
  tags?: string[];
  /** Optional author-only controls rendered beside the post link. */
  authorActions?: ReactNode;
}

/**
 * Renders a blog post card with author information, optional tags, engagement metrics, and a link to the full post.
 *
 * @param props - Post data and metadata used to populate the card.
 * @returns The rendered post card.
 */
export function PostCard({
  postId,
  title,
  body,
  imageUrl,
  commentCount,
  likeCount,
  isLiked,
  isBookmarked,
  createdAt,
  authorId,
  authorName,
  authorUsername,
  authorAvatarUrl,
  tags,
  authorActions,
}: PostCardProps) {
  const displayName = authorName?.trim() || "Unknown";
  const postHref = `/blog/${postId}`;
  const profileHref = authorUsername ? buildProfilePath(authorUsername) : null;
  const parsedBody = parsePostBody(body);
  const excerpt =
    parsedBody.kind === "structured"
      ? extractPlainText(parsedBody.document.blocks)
      : "";

  return (
    <Card className="surface-card rounded-sm pt-0 pb-card gap-0 flex flex-col h-full transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[3/2] w-full overflow-hidden">
        <CoverImage
          src={imageUrl}
          alt={title}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover"
        />
      </div>

      <CardHeader className="surface-divider border-b [.border-b]:pb-card pb-card pt-card px-card">
        <div className="flex items-center gap-inline">
          <UserAvatar
            userId={authorId}
            name={displayName}
            avatarUrl={authorAvatarUrl}
            className="size-6 shrink-0"
          />
          {profileHref ? (
            <Link
              href={profileHref}
              className="type-supporting hover:text-primary hover:underline"
            >
              {displayName}
            </Link>
          ) : (
            <span className="type-supporting">{displayName}</span>
          )}
          <span className="text-muted-foreground">·</span>
          <time
            dateTime={new Date(createdAt).toISOString()}
            className="type-supporting text-muted-foreground"
          >
            {new Date(createdAt).toLocaleDateString("en-US", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
        </div>
      </CardHeader>

      <CardContent className="pt-card pb-card px-card flex-1">
        <Link href={postHref}>
          <h2 className="type-card-title mb-card-stack hover:underline hover:decoration-primary">
            {title}
          </h2>
        </Link>
        {(tags ?? []).length > 0 && (
          <div className="mb-card-stack flex flex-wrap gap-inline">
            {(tags ?? []).map((tag) => (
              <TagPill key={tag} tag={tag} />
            ))}
          </div>
        )}
        <p className="text-muted-foreground line-clamp-3">{excerpt}</p>
      </CardContent>

      <CardFooter className="surface-divider border-t [.border-t]:pt-card pt-card px-card flex flex-wrap items-center justify-between">
        <span className="flex items-center gap-stack type-supporting text-muted-foreground">
          <span className="flex items-center gap-inline-tight">
            <MessageSquare className="size-3.5" />
            {commentCount}
          </span>
          <LikeButton postId={postId} isLiked={isLiked} likeCount={likeCount} />
          <BookmarkButton postId={postId} isBookmarked={isBookmarked} />
        </span>
        <div className="flex items-center gap-inline">
          {authorActions}
          <Link
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "density-target hover:text-foreground",
            )}
            href={postHref}
          >
            Read More
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
