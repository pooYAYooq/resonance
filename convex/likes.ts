/**
 * Convex mutations for toggling likes on posts and comments.
 *
 * Data access: reads from and writes to the `likes` and `commentLikes`
 * tables, and patches denormalized `likeCount` on `posts`/`comments`.
 * Auth: both mutations require a valid session via
 * `authComponent.safeGetAuthUser`; unauthenticated callers receive a
 * `ConvexError("Unauthorized")`.
 */
import { ConvexError, v } from "convex/values";
import {
  paginationOptsValidator,
  paginationResultValidator,
  type PaginationOptions,
} from "convex/server";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { authComponent } from "./auth";
import { incrementAuthorAnalytics } from "./analytics";
import { updateDiscoverPostEngagement } from "./discoverProjection";
import { requirePublishedPost } from "./postLifecycle";
import {
  hydratePostSummary,
  collectionPostSummaryValidator,
  type CollectionPostSummary,
} from "./postSummary";
import { usernamesForOwners } from "./usernameModel";
import { recordEngagementNotification } from "./notificationEvents";

function validatePageSize(options: {
  numItems: number;
  maximumRowsRead?: number;
}) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 20
  ) {
    throw new ConvexError("Page size must be a safe integer between 1 and 20.");
  }
  if (
    options.maximumRowsRead !== undefined &&
    (!Number.isSafeInteger(options.maximumRowsRead) ||
      options.maximumRowsRead < 1 ||
      options.maximumRowsRead > 20)
  ) {
    throw new ConvexError(
      "Pagination rows must be a safe integer between 1 and 20.",
    );
  }
}

function validateLikeCount(likeCount: number) {
  if (!Number.isSafeInteger(likeCount) || likeCount < 0) {
    throw new ConvexError("Like count is corrupted.");
  }
}

export async function getLikedPostsForUser(
  ctx: QueryCtx,
  args: { paginationOpts: PaginationOptions; viewerId: string },
) {
  const result = await ctx.db
    .query("likes")
    .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", args.viewerId))
    .order("desc")
    .paginate(args.paginationOpts);

  const posts = await Promise.all(
    result.page.map(async (like) => {
      const post = await ctx.db.get(like.postId);
      return post && post.status === "published" ? post : null;
    }),
  );
  const usernames = await usernamesForOwners(
    ctx,
    posts
      .filter((post): post is Doc<"posts"> => post !== null)
      .map((post) => post.authorId),
  );

  const hydrated = await Promise.all(
    posts.map(async (post, index): Promise<CollectionPostSummary | null> => {
      if (!post) {
        return null;
      }
      return {
        ...(await hydratePostSummary(
          ctx,
          post,
          args.viewerId,
          usernames.get(post.authorId) ?? null,
        )),
        addedAt: result.page[index].createdAt,
      };
    }),
  );

  return {
    ...result,
    page: hydrated.filter(
      (post): post is CollectionPostSummary => post !== null,
    ),
  };
}

export const getLikedPosts = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(collectionPostSummaryValidator),
  handler: async (ctx, args) => {
    validatePageSize(args.paginationOpts);

    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    return await getLikedPostsForUser(ctx, {
      paginationOpts: args.paginationOpts,
      viewerId: authUser._id,
    });
  },
});

/**
 * Toggles a like on a post for the currently authenticated user.
 *
 * If the user has already liked the post, the like is removed and the post's
 * `likeCount` is decremented. If not, a new like is created and `likeCount` is
 * incremented.
 *
 * @param args.postId - `Id<"posts">`: the document ID of the target post.
 * @returns `{ liked: boolean, likeCount: number }`: whether the post is now
 *   liked by the caller and the current like count.
 * @throws `ConvexError("Unauthorized")` if the caller has no valid session.
 * @throws `ConvexError("Post not found.")` if the post does not exist.
 */
export const toggleLike = mutation({
  args: {
    postId: v.id("posts"),
  },
  returns: v.object({ liked: v.boolean(), likeCount: v.number() }),
  handler: async (ctx, args) => {
    // Auth gate — derives identity server-side rather than accepting a userId argument.
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const post = await requirePublishedPost(ctx, args.postId);
    validateLikeCount(post.likeCount);

    const existingLike = await ctx.db
      .query("likes")
      .withIndex("by_postId_and_userId", (q) =>
        q.eq("postId", args.postId).eq("userId", user._id),
      )
      .unique();

    if (existingLike) {
      if (post.likeCount === 0) {
        throw new ConvexError("Like count cannot be decremented below zero.");
      }
      await ctx.db.delete(existingLike._id);
      const nextCount = post.likeCount - 1;
      await ctx.db.patch(args.postId, {
        likeCount: nextCount,
      });
      await updateDiscoverPostEngagement(ctx, args.postId, {
        likeCount: nextCount,
      });
      await incrementAuthorAnalytics(ctx, post.authorId, "likesReceived", -1);
      return { liked: false, likeCount: nextCount };
    }

    if (post.likeCount === Number.MAX_SAFE_INTEGER) {
      throw new ConvexError(
        "Like count cannot exceed Number.MAX_SAFE_INTEGER.",
      );
    }
    await ctx.db.insert("likes", {
      postId: args.postId,
      userId: user._id,
      createdAt: Date.now(),
    });
    await recordEngagementNotification(ctx, {
      type: "post_like",
      recipientId: post.authorId,
      actorId: user._id,
      postId: args.postId,
    });
    const nextCount = post.likeCount + 1;
    await ctx.db.patch(args.postId, {
      likeCount: nextCount,
    });
    await updateDiscoverPostEngagement(ctx, args.postId, {
      likeCount: nextCount,
    });
    await incrementAuthorAnalytics(ctx, post.authorId, "likesReceived", 1);
    return { liked: true, likeCount: nextCount };
  },
});

/**
 * Toggles a like on a comment for the currently authenticated user.
 *
 * Mirrors `toggleLike` for posts: one like per user per comment, with a
 * denormalized `comment.likeCount` kept in sync in the same transaction.
 *
 * @param args.commentId - `Id<"comments">`: the document ID of the target comment.
 * @returns `{ liked: boolean, likeCount: number }`: whether the comment is now
 *   liked by the caller and the current like count.
 * @throws `ConvexError("Unauthorized")` if the caller has no valid session.
 * @throws `ConvexError("Comment not found.")` if the comment does not exist.
 */
export const toggleCommentLike = mutation({
  args: {
    commentId: v.id("comments"),
  },
  returns: v.object({ liked: v.boolean(), likeCount: v.number() }),
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const comment = await ctx.db.get(args.commentId);
    if (!comment || comment.deletedAt !== undefined) {
      throw new ConvexError("Comment not found.");
    }
    await requirePublishedPost(ctx, comment.postId);
    validateLikeCount(comment.likeCount);

    const existingLike = await ctx.db
      .query("commentLikes")
      .withIndex("by_commentId_and_userId", (q) =>
        q.eq("commentId", args.commentId).eq("userId", user._id),
      )
      .unique();

    if (existingLike) {
      if (comment.likeCount === 0) {
        throw new ConvexError("Like count cannot be decremented below zero.");
      }
      await ctx.db.delete(existingLike._id);
      const nextCount = comment.likeCount - 1;
      await ctx.db.patch(args.commentId, {
        likeCount: nextCount,
      });
      return { liked: false, likeCount: nextCount };
    }

    if (comment.likeCount === Number.MAX_SAFE_INTEGER) {
      throw new ConvexError(
        "Like count cannot exceed Number.MAX_SAFE_INTEGER.",
      );
    }
    await ctx.db.insert("commentLikes", {
      commentId: args.commentId,
      userId: user._id,
      createdAt: Date.now(),
    });
    await recordEngagementNotification(ctx, {
      type: "comment_like",
      recipientId: comment.authorId,
      actorId: user._id,
      postId: comment.postId,
      commentId: args.commentId,
    });
    const nextCount = comment.likeCount + 1;
    await ctx.db.patch(args.commentId, {
      likeCount: nextCount,
    });
    return { liked: true, likeCount: nextCount };
  },
});
