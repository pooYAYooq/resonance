/**
 * BookmarkButton — self-contained save/unsave button for posts.
 *
 * Mirrors `FollowButton`'s structure (the FollowButton precedent, per
 * the 1.5 spec): a self-subscribing client component that owns its
 * `useMutation` and `useQuery` for the bookmark toggle. Correct
 * authenticated initial state comes from server-rendered props; the private
 * live query reconciles changes after authentication resolves.
 *
 * Auth gate: anonymous click redirects to /auth/login. Uses the
 * render-time `prev`-state reconciler (no `useEffect`) shared with
 * `LikeToggle` and `FollowButton`.
 */

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Bookmark, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buildAuthHref, getCurrentReturnTo } from "@/lib/auth-return";

interface BookmarkButtonProps {
  /** Convex document ID of the post to bookmark/unbookmark. */
  postId: Id<"posts">;
  /** Button size; mirrors the adjacent `LikeButton` default of `"sm"`. */
  size?: "sm" | "default";
  /** Server-derived bookmark state used before the live query resolves. */
  isBookmarked: boolean;
  presentation?: "compact" | "reader" | "collection" | "icon";
  postTitle?: string;
}

export function BookmarkButton({
  postId,
  size = "sm",
  isBookmarked,
  presentation = "compact",
  postTitle,
}: BookmarkButtonProps) {
  const [isPending, startTransition] = useTransition();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();

  const isBookmarkedQuery = useQuery(
    api.bookmarks.isBookmarked,
    !isLoading && isAuthenticated ? { postId } : "skip",
  );
  const toggleBookmark = useMutation(api.bookmarks.toggleBookmark);

  const [localSaved, setLocalSaved] = useState(isBookmarked);
  const [prevIsBookmarked, setPrevIsBookmarked] = useState<boolean | undefined>(
    undefined,
  );

  if (isBookmarkedQuery !== prevIsBookmarked) {
    setPrevIsBookmarked(isBookmarkedQuery);
    setLocalSaved(isBookmarkedQuery ?? isBookmarked);
  }

  const handleClick = () => {
    if (isPending || isLoading) return;
    if (!isAuthenticated) {
      router.push(buildAuthHref("/auth/login", getCurrentReturnTo()));
      return;
    }

    startTransition(async () => {
      try {
        const result = await toggleBookmark({ postId });
        setLocalSaved(result.bookmarked);
        toast.success(result.bookmarked ? "Post saved" : "Removed from Saved");
      } catch {
        toast.error("Something went wrong");
      }
    });
  };

  return (
    <Button
      variant={presentation === "reader" ? "outline" : "ghost"}
      size={
        presentation === "reader"
          ? "lg"
          : presentation === "icon"
            ? "icon-sm"
            : size
      }
      className={cn(
        "density-target",
        presentation === "icon" && "density-icon-standard",
        presentation === "reader" && "min-w-24",
        presentation === "collection" && "min-h-10",
      )}
      onClick={handleClick}
      disabled={isLoading}
      aria-disabled={isPending || isLoading}
      aria-label={
        postTitle
          ? localSaved
            ? `Remove “${postTitle}” from Saved`
            : `Save “${postTitle}”`
          : localSaved
            ? "Remove from Saved"
            : "Save post"
      }
      aria-pressed={localSaved}
    >
      {isPending ? (
        <Loader2
          data-icon={
            presentation === "reader" || presentation === "collection"
              ? "inline-start"
              : undefined
          }
          className="animate-spin"
        />
      ) : (
        <Bookmark
          data-icon={
            presentation === "reader" || presentation === "collection"
              ? "inline-start"
              : undefined
          }
          className={cn(localSaved && "text-primary")}
          fill={localSaved ? "currentColor" : "none"}
        />
      )}
      {(presentation === "reader" || presentation === "collection") && (
        <span>{localSaved ? "Saved" : "Save"}</span>
      )}
    </Button>
  );
}
