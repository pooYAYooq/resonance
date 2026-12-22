import { avatarUrl } from "./avatars";
/**
 * Convex query and mutation for blog post comments.
 *
 * Data access: reads from and writes to the `comments` table.
 * Auth: `createComment` requires a valid session via `authComponent.safeGetAuthUser`;
 * unauthenticated callers receive a `ConvexError("Unauthorized")`.
 */
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { authComponent } from "./auth";
import { updateDiscoverPostEngagement } from "./discoverProjection";
import { getPublishedPost, requirePublishedPost } from "./postLifecycle";
import { usernamesForOwners } from "./usernameModel";
import { recordEngagementNotification } from "./notificationEvents";
import { COMMENT_CREATION_LIMIT, rateLimiter } from "./rateLimiter";
import { commentOrderKey } from "./commentOrder";

function validatePaginationOptions(options: {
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

const commentResultValidator = v.object({
  _id: v.id("comments"),
  _creationTime: v.number(),
  postId: v.id("posts"),
  authorId: v.string(),
  authorName: v.string(),
  authorUsername: v.union(v.string(), v.null()),
  body: v.string(),
  likeCount: v.number(),
  createdAt: v.number(),
  authorAvatarUrl: v.union(v.string(), v.null()),
  isLiked: v.boolean(),
  isPostAuthor: v.boolean(),
  rootId: v.optional(v.id("comments")),
  replyToId: v.optional(v.id("comments")),
  deletedAt: v.optional(v.number()),
  editedAt: v.optional(v.number()),
  replyCount: v.optional(v.number()),
  directReplyCount: v.optional(v.number()),
  hiddenAt: v.optional(v.number()),
  orderKey: v.string(),
  replyTargetName: v.union(v.string(), v.null()),
});

async function enrichComments(
  ctx: QueryCtx,
  comments: Doc<"comments">[],
  postAuthorId: string,
) {
  const authUser = await authComponent.safeGetAuthUser(ctx);
  const users = new Map<string, Promise<Doc<"users"> | null>>();
  const getUser = (id: string) => {
    let user = users.get(id);
    if (!user) {
      user = ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", id))
        .unique();
      users.set(id, user);
    }
    return user;
  };

  const usernames = await usernamesForOwners(
    ctx,
    comments.map((comment) => comment.authorId),
  );

  return await Promise.all(
    comments.map(async (comment) => {
      if (comment.deletedAt !== undefined) {
        return {
          ...comment,
          authorId: "",
          authorName: "",
          authorUsername: null,
          authorAvatarUrl: null,
          isLiked: false,
          isPostAuthor: false,
          replyTargetName: null,
        };
      }
      const user = await getUser(comment.authorId);
      let replyTargetName: string | null = null;
      if (comment.replyToId && comment.replyToId !== comment.rootId) {
        const target = await ctx.db.get(comment.replyToId);
        replyTargetName =
          !target || target.deletedAt !== undefined
            ? "a deleted comment"
            : (await getUser(target.authorId))?.displayName?.trim() ||
              "Unknown";
      }

      let isLiked = false;
      if (authUser) {
        const like = await ctx.db
          .query("commentLikes")
          .withIndex("by_commentId_and_userId", (q) =>
            q.eq("commentId", comment._id).eq("userId", authUser._id),
          )
          .unique();
        isLiked = !!like;
      }

      return {
        ...comment,
        replyTargetName,
        authorName: user?.displayName?.trim() || "Unknown",
        likeCount: comment.likeCount,
        authorUsername: usernames.get(comment.authorId) ?? null,
        authorAvatarUrl: await avatarUrl(ctx, user),
        isLiked,
        isPostAuthor: comment.authorId === postAuthorId,
      };
    }),
  );
}

function validateCommentCountForIncrement(commentCount: number) {
  if (!Number.isSafeInteger(commentCount) || commentCount < 0) {
    throw new ConvexError("Comment count is corrupted.");
  }
  if (commentCount === Number.MAX_SAFE_INTEGER) {
    throw new ConvexError(
      "Comment count cannot exceed Number.MAX_SAFE_INTEGER.",
    );
  }
}

export const getViewerId = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) =>
    (await authComponent.safeGetAuthUser(ctx))?._id ?? null,
});

/**
 * Fetches paginated comments for a given post, ordered newest-first.
 *
 * @param args.postId - `Id<"posts">`: the document ID of the target post.
 * @param args.paginationOpts - `PaginationOptions`: Convex pagination config.
 * @returns `PaginationResult`: paginated result where `page` contains comments with
 *   `authorAvatarUrl` (`string | null`), `likeCount` (`number`), `isLiked` (`boolean`, always `false` for unauthenticated
 *   callers), plus `isDone` and `continueCursor`.
 */
export const getCommentsByPostId = query({
  args: {
    postId: v.id("posts"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(commentResultValidator),
  handler: async (ctx, args) => {
    validatePaginationOptions(args.paginationOpts);

    const post = await getPublishedPost(ctx, args.postId);
    if (!post) {
      return {
        page: [],
        isDone: true,
        continueCursor: args.paginationOpts.cursor ?? "",
      };
    }

    const result = await ctx.db
      .query("comments")
      .withIndex(
        "by_postId_and_rootId_and_hiddenAt_and_createdAt_and_orderKey",
        (q) =>
          q
            .eq("postId", args.postId)
            .eq("rootId", undefined)
            .eq("hiddenAt", undefined),
      )
      .order("desc")
      .paginate(args.paginationOpts);

    const page = await enrichComments(ctx, result.page, post.authorId);

    return { ...result, page };
  },
});

export const getReplies = query({
  args: {
    postId: v.id("posts"),
    rootId: v.id("comments"),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(commentResultValidator),
  handler: async (ctx, args) => {
    validatePaginationOptions(args.paginationOpts);
    const [post, root] = await Promise.all([
      getPublishedPost(ctx, args.postId),
      ctx.db.get(args.rootId),
    ]);
    if (!post || !root || root.postId !== args.postId || root.rootId) {
      return {
        page: [],
        isDone: true,
        continueCursor: args.paginationOpts.cursor ?? "",
      };
    }
    const result = await ctx.db
      .query("comments")
      .withIndex("by_rootId_and_hiddenAt_and_createdAt_and_orderKey", (q) =>
        q.eq("rootId", args.rootId).eq("hiddenAt", undefined),
      )
      .order("asc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await enrichComments(ctx, result.page, post.authorId),
    };
  },
});

/** A bounded chronological page on either side of a directly linked reply. */
export const getReplyWindow = query({
  args: {
    postId: v.id("posts"),
    rootId: v.id("comments"),
    anchorId: v.id("comments"),
    direction: v.union(v.literal("before"), v.literal("after")),
  },
  returns: v.object({
    page: v.array(commentResultValidator),
    hasMore: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const [post, root, anchor] = await Promise.all([
      getPublishedPost(ctx, args.postId),
      ctx.db.get(args.rootId),
      ctx.db.get(args.anchorId),
    ]);
    if (
      !post ||
      !root ||
      root.postId !== args.postId ||
      root.rootId ||
      !anchor ||
      anchor.rootId !== root._id ||
      anchor.postId !== post._id
    )
      return { page: [], hasMore: false };
    const before = args.direction === "before";
    const equal = await ctx.db
      .query("comments")
      .withIndex("by_rootId_and_hiddenAt_and_createdAt_and_orderKey", (q) => {
        const range = q
          .eq("rootId", root._id)
          .eq("hiddenAt", undefined)
          .eq("createdAt", anchor.createdAt);
        return before
          ? range.lt("orderKey", anchor.orderKey)
          : range.gt("orderKey", anchor.orderKey);
      })
      .order(before ? "desc" : "asc")
      .take(21);
    const other =
      equal.length < 21
        ? await ctx.db
            .query("comments")
            .withIndex(
              "by_rootId_and_hiddenAt_and_createdAt_and_orderKey",
              (q) => {
                const range = q
                  .eq("rootId", root._id)
                  .eq("hiddenAt", undefined);
                return before
                  ? range.lt("createdAt", anchor.createdAt)
                  : range.gt("createdAt", anchor.createdAt);
              },
            )
            .order(before ? "desc" : "asc")
            .take(21 - equal.length)
        : [];
    const items = [...equal, ...other];
    const page = items.slice(0, 20);
    if (before) page.reverse();
    return {
      page: await enrichComments(ctx, page, post.authorId),
      hasMore: items.length > 20,
    };
  },
});

/**
 * Creates a new comment on a post, requiring an authenticated session.
 *
 * Derives `authorId` and `authorName` from the authenticated user — callers
 * must not supply these fields directly. Throws if no valid session is found.
 *
 * @param args.body - `string`: the comment text.
 * @param args.postId - `Id<"posts">`: the document ID of the post to comment on.
 * @returns `Id<"comments">`: the document ID of the newly created comment.
 * @throws `ConvexError("Unauthorized")` if the caller has no valid session.
 */
export const createComment = mutation({
  args: {
    body: v.string(),
    postId: v.id("posts"),
    replyToId: v.optional(v.id("comments")),
  },
  returns: v.id("comments"),
  handler: async (ctx, args) => {
    // Auth gate — derives identity server-side rather than accepting a userId argument.
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const body = args.body.trim();
    if (body.length < 3 || body.length > 1000) {
      throw new ConvexError("Comment must be between 3 and 1000 characters.");
    }

    const post = await requirePublishedPost(ctx, args.postId);
    validateCommentCountForIncrement(post.commentCount);

    const target = args.replyToId ? await ctx.db.get(args.replyToId) : null;
    if (
      args.replyToId &&
      (!target ||
        target.postId !== args.postId ||
        target.deletedAt !== undefined)
    ) {
      throw new ConvexError("Reply target is unavailable.");
    }
    const rootId = target ? (target.rootId ?? target._id) : undefined;
    if (target) {
      const count = target.directReplyCount ?? 0;
      validateCommentCountForIncrement(count);
      await ctx.db.patch(target._id, { directReplyCount: count + 1 });
    }
    if (rootId) {
      const root = await ctx.db.get(rootId);
      if (!root || root.postId !== args.postId || root.rootId) {
        throw new ConvexError("Reply thread is unavailable.");
      }
      const replyCount = root.replyCount ?? 0;
      validateCommentCountForIncrement(replyCount);
      await ctx.db.patch(rootId, { replyCount: replyCount + 1 });
    }

    const allowance = await rateLimiter.limit(ctx, COMMENT_CREATION_LIMIT, {
      key: user._id,
    });
    if (!allowance.ok) {
      throw new ConvexError(
        `You are commenting too quickly. Try again in ${Math.ceil((allowance.retryAfter ?? 60000) / 1000)} seconds.`,
      );
    }
    const commentId = await ctx.db.insert("comments", {
      postId: args.postId,
      body,
      authorId: user._id,
      authorName: user.name?.trim() || "Anonymous",
      likeCount: 0,
      createdAt: Date.now(),
      orderKey: "pending",
      ...(target ? { rootId, replyToId: target._id } : {}),
    });
    const inserted = await ctx.db.get(commentId);
    if (!inserted) throw new ConvexError("Comment could not be created.");
    await ctx.db.patch(commentId, {
      orderKey: commentOrderKey(commentId, inserted._creationTime),
    });

    await recordEngagementNotification(ctx, {
      type: "comment",
      recipientId: target?.authorId ?? post.authorId,
      actorId: user._id,
      postId: args.postId,
      commentId,
    });

    const nextCount = post.commentCount + 1;
    await ctx.db.patch(args.postId, {
      commentCount: nextCount,
    });
    await updateDiscoverPostEngagement(ctx, args.postId, {
      commentCount: nextCount,
    });

    return commentId;
  },
});

export const editComment = mutation({
  args: { commentId: v.id("comments"), body: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new ConvexError("Unauthorized");
    const comment = await ctx.db.get(args.commentId);
    if (
      !comment ||
      comment.deletedAt !== undefined ||
      comment.authorId !== user._id
    ) {
      throw new ConvexError("Comment unavailable.");
    }
    await requirePublishedPost(ctx, comment.postId);
    const body = args.body.trim();
    if (body.length < 3 || body.length > 1000) {
      throw new ConvexError("Comment must be between 3 and 1000 characters.");
    }
    if (body !== comment.body)
      await ctx.db.patch(comment._id, { body, editedAt: Date.now() });
    return null;
  },
});

export const deleteComment = mutation({
  args: { commentId: v.id("comments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new ConvexError("Unauthorized");
    return deleteCommentForOwner(ctx, args, user._id);
  },
});

export async function deleteCommentForOwner(
  ctx: MutationCtx,
  args: { commentId: Id<"comments"> },
  ownerId: string,
) {
  const comment = await ctx.db.get(args.commentId);
  if (!comment || comment.authorId !== ownerId)
    throw new ConvexError("Comment unavailable.");
  if (comment.deletedAt !== undefined) return null;
  const post = await requirePublishedPost(ctx, comment.postId);
  if (!Number.isSafeInteger(post.commentCount) || post.commentCount < 1)
    throw new ConvexError("Comment count is corrupted.");
  if (comment.rootId) {
    const root = await ctx.db.get(comment.rootId);
    if (
      !root ||
      !Number.isSafeInteger(root.replyCount) ||
      (root.replyCount ?? 0) < 1
    )
      throw new ConvexError("Reply count is corrupted.");
    const remaining = root.replyCount! - 1;
    await ctx.db.patch(root._id, {
      replyCount: remaining,
      ...(root.deletedAt !== undefined && remaining === 0
        ? { hiddenAt: Date.now() }
        : {}),
    });
    if (comment.replyToId) {
      const target = await ctx.db.get(comment.replyToId);
      if (!target || (target.directReplyCount ?? 0) < 1)
        throw new ConvexError("Reply target count is corrupted.");
      const remainingDirect = target.directReplyCount! - 1;
      await ctx.db.patch(target._id, {
        directReplyCount: remainingDirect,
        ...(target.deletedAt !== undefined &&
        target.rootId &&
        remainingDirect === 0
          ? { hiddenAt: Date.now() }
          : {}),
      });
    }
  }
  await ctx.db.patch(comment._id, {
    body: "",
    deletedAt: Date.now(),
    likeCount: 0,
    ...((comment.rootId
      ? (comment.directReplyCount ?? 0)
      : (comment.replyCount ?? 0)) === 0
      ? { hiddenAt: Date.now() }
      : {}),
  });
  await ctx.db.patch(post._id, { commentCount: post.commentCount - 1 });
  await updateDiscoverPostEngagement(ctx, post._id, {
    commentCount: post.commentCount - 1,
  });
  await ctx.scheduler.runAfter(0, internal.comments.cleanupDeletedComment, {
    commentId: comment._id,
  });
  return null;
}

export const cleanupDeletedComment = internalMutation({
  args: { commentId: v.id("comments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const likes = await ctx.db
      .query("commentLikes")
      .withIndex("by_commentId_and_userId", (q) =>
        q.eq("commentId", args.commentId),
      )
      .take(50);
    for (const like of likes) await ctx.db.delete(like._id);
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_commentId", (q) => q.eq("commentId", args.commentId))
      .take(50);
    for (const notification of notifications) {
      if (notification.readAt === undefined) {
        const recipient = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) =>
            q.eq("userId", notification.recipientId),
          )
          .unique();
        if (recipient)
          await ctx.db.patch(recipient._id, {
            unreadNotificationCount: Math.max(
              0,
              recipient.unreadNotificationCount - 1,
            ),
          });
      }
      await ctx.db.delete(notification._id);
    }
    if (likes.length === 50 || notifications.length === 50)
      await ctx.scheduler.runAfter(
        0,
        internal.comments.cleanupDeletedComment,
        args,
      );
    return null;
  },
});

async function sameTimeNeighbors(
  ctx: QueryCtx,
  comment: Doc<"comments">,
  before: boolean,
  limit: number,
) {
  const direction = before ? "desc" : "asc";
  if (comment.rootId) {
    return await ctx.db
      .query("comments")
      .withIndex("by_rootId_and_hiddenAt_and_createdAt_and_orderKey", (q) => {
        const range = q
          .eq("rootId", comment.rootId)
          .eq("hiddenAt", undefined)
          .eq("createdAt", comment.createdAt);
        return before
          ? range.lt("orderKey", comment.orderKey)
          : range.gt("orderKey", comment.orderKey);
      })
      .order(direction)
      .take(limit);
  }
  return await ctx.db
    .query("comments")
    .withIndex(
      "by_postId_and_rootId_and_hiddenAt_and_createdAt_and_orderKey",
      (q) => {
        const range = q
          .eq("postId", comment.postId)
          .eq("rootId", undefined)
          .eq("hiddenAt", undefined)
          .eq("createdAt", comment.createdAt);
        return before
          ? range.lt("orderKey", comment.orderKey)
          : range.gt("orderKey", comment.orderKey);
      },
    )
    .order(direction)
    .take(limit);
}

/** A bounded, directly addressable conversation for notification deep links. */
export const getCommentDestination = query({
  // Route segments are untrusted strings; malformed links get the same fallback.
  args: { postId: v.string(), commentId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      post: v.object({
        id: v.id("posts"),
        title: v.string(),
        authorName: v.string(),
        imageUrl: v.union(v.string(), v.null()),
        publishedAt: v.union(v.number(), v.null()),
        tags: v.array(v.string()),
        commentCount: v.number(),
      }),
      comment: v.union(v.null(), commentResultValidator),
      root: v.union(v.null(), commentResultValidator),
      nearby: v.array(commentResultValidator),
      olderCount: v.number(),
      hasEarlierReplies: v.boolean(),
      hasLaterReplies: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    const postId = ctx.db.normalizeId("posts", args.postId);
    if (!postId) return null;
    const post = await getPublishedPost(ctx, postId);
    if (!post) return null;
    const author = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", post.authorId))
      .unique();
    const summary = {
      id: post._id,
      title: post.title,
      authorName: author?.displayName?.trim() || "Unknown",
      publishedAt: post.publishedAt ?? null,
      tags: post.tags,
      commentCount: post.commentCount,
      imageUrl: post.imageStorageId
        ? await ctx.storage.getUrl(post.imageStorageId)
        : null,
    };
    const commentId = ctx.db.normalizeId("comments", args.commentId);
    const comment = commentId ? await ctx.db.get(commentId) : null;
    if (!comment || comment.postId !== postId)
      return {
        post: summary,
        comment: null,
        root: null,
        nearby: [],
        olderCount: 0,
        hasEarlierReplies: false,
        hasLaterReplies: false,
      };
    const root = comment.rootId ? await ctx.db.get(comment.rootId) : null;
    if (root && root.postId === postId) {
      const [equalOlder, prior, equalNewer, later] = await Promise.all([
        sameTimeNeighbors(ctx, comment, true, 5),
        ctx.db
          .query("comments")
          .withIndex("by_rootId_and_hiddenAt_and_createdAt_and_orderKey", (q) =>
            q
              .eq("rootId", root._id)
              .eq("hiddenAt", undefined)
              .lt("createdAt", comment.createdAt),
          )
          .order("desc")
          .take(5),
        sameTimeNeighbors(ctx, comment, false, 5),
        ctx.db
          .query("comments")
          .withIndex("by_rootId_and_hiddenAt_and_createdAt_and_orderKey", (q) =>
            q
              .eq("rootId", root._id)
              .eq("hiddenAt", undefined)
              .gt("createdAt", comment.createdAt),
          )
          .order("asc")
          .take(5),
      ]);
      const older = [...equalOlder, ...prior].slice(0, 4).reverse();
      const surrounding = older.concat([...equalNewer, ...later].slice(0, 4));
      const [selected, enrichedRoot, ...nearby] = await enrichComments(
        ctx,
        [comment, root, ...surrounding],
        post.authorId,
      );
      return {
        post: summary,
        comment: selected,
        root: enrichedRoot,
        nearby,
        olderCount: older.length,
        hasEarlierReplies: equalOlder.length + prior.length > 4,
        hasLaterReplies: equalNewer.length + later.length > 4,
      };
    }
    const [equalOlder, prior, equalNewer, later] = await Promise.all([
      sameTimeNeighbors(ctx, comment, true, 4),
      ctx.db
        .query("comments")
        .withIndex(
          "by_postId_and_rootId_and_hiddenAt_and_createdAt_and_orderKey",
          (q) =>
            q
              .eq("postId", postId)
              .eq("rootId", undefined)
              .eq("hiddenAt", undefined)
              .lt("createdAt", comment.createdAt),
        )
        .order("desc")
        .take(4),
      sameTimeNeighbors(ctx, comment, false, 4),
      ctx.db
        .query("comments")
        .withIndex(
          "by_postId_and_rootId_and_hiddenAt_and_createdAt_and_orderKey",
          (q) =>
            q
              .eq("postId", postId)
              .eq("rootId", undefined)
              .eq("hiddenAt", undefined)
              .gt("createdAt", comment.createdAt),
        )
        .order("asc")
        .take(4),
    ]);
    const older = [...equalOlder, ...prior].slice(0, 4).reverse();
    const neighbors = older.concat([...equalNewer, ...later].slice(0, 4));
    const [selected, ...nearby] = await enrichComments(
      ctx,
      [comment, ...neighbors],
      post.authorId,
    );
    return {
      post: summary,
      comment: selected,
      root: null,
      nearby,
      olderCount: older.length,
      hasEarlierReplies: false,
      hasLaterReplies: false,
    };
  },
});
