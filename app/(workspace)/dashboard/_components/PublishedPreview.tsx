"use client";

import Link from "next/link";
import { useConvexAuth, usePaginatedQuery, useQuery } from "convex/react";
import { Newspaper } from "lucide-react";
import { WorkspaceLoading } from "@/app/(workspace)/_components/WorkspaceLoading";
import { api } from "@/convex/_generated/api";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/web/EmptyState";
import { PostCard } from "@/components/web/PostCard";
import { AccountUnavailable } from "./AccountUnavailable";
import { DASHBOARD_PREVIEW_LIMIT } from "./previewConstants";

export function PublishedPreview() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const currentUser = useQuery(
    api.users.getCurrentUser,
    !isLoading && isAuthenticated ? {} : "skip",
  );
  const { results, isLoading: listLoading } = usePaginatedQuery(
    api.posts.getPostsByAuthorId,
    !isLoading && isAuthenticated && currentUser?.userId
      ? { authorId: currentUser.userId }
      : "skip",
    { initialNumItems: DASHBOARD_PREVIEW_LIMIT },
  );

  return (
    <section
      aria-labelledby="published-preview-title"
      className="space-y-stack"
    >
      <div className="flex items-center justify-between gap-stack">
        <h2 id="published-preview-title" className="type-section-title">
          My Posts
        </h2>
        <Button asChild variant="ghost" size="sm" className="density-target">
          <Link href="/dashboard/published">View My Posts</Link>
        </Button>
      </div>
      {currentUser === null ? (
        <AccountUnavailable />
      ) : !currentUser || (listLoading && results.length === 0) ? (
        <WorkspaceLoading label="Loading published posts" variant="cards" />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="No published posts yet"
          description="Publish a draft or start a new post to share your work."
          action={
            <Button asChild className="density-target">
              <Link href="/create">Write a Post</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-stack md:grid-cols-3">
          {results.map((post) => (
            <PostCard
              key={post._id}
              postId={post._id}
              title={post.title}
              body={post.body}
              imageUrl={post.imageUrl}
              commentCount={post.commentCount}
              likeCount={post.likeCount ?? 0}
              isLiked={post.isLiked ?? false}
              isBookmarked={post.isBookmarked}
              createdAt={post.createdAt}
              authorId={post.authorId}
              authorName={post.authorName}
              authorUsername={post.authorUsername}
              authorAvatarUrl={post.authorAvatarUrl}
              tags={post.tags}
              authorActions={
                <div className="flex items-center gap-inline">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/create?editPostId=${post._id}`}>Edit</Link>
                  </Button>
                  <Link
                    href={`/blog/${post._id}`}
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    View Post
                  </Link>
                </div>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
