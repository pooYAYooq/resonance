import { avatarUrl } from "./avatars";
import { ConvexError, v } from "convex/values";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { internalMutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent } from "./auth";
import type { Doc } from "./_generated/dataModel";
import { usernamesForOwners } from "./usernameModel";
const hydratedPostValidator = v.object({
  _id: v.id("posts"),
  _creationTime: v.number(),
  title: v.string(),
  body: v.string(),
  tags: v.array(v.string()),
  authorId: v.string(),
  imageStorageId: v.optional(v.id("_storage")),
  status: v.union(v.literal("draft"), v.literal("published")),
  publishedAt: v.optional(v.number()),
  commentCount: v.number(),
  likeCount: v.number(),
  uniqueViewCount: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
  imageUrl: v.union(v.string(), v.null()),
  authorName: v.union(v.string(), v.null()),
  authorUsername: v.union(v.string(), v.null()),
  authorAvatarUrl: v.union(v.string(), v.null()),
  isLiked: v.boolean(),
  isBookmarked: v.boolean(),
});

export const FEED_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const FEED_PAGE_SIZE = 20;
export const FEED_BATCH_SIZE = 100;

export const getFeed = query({
  args: {
    asOf: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(hydratedPostValidator),
  handler: async (ctx, args) => {
    if (
      args.paginationOpts.numItems !== FEED_PAGE_SIZE ||
      args.paginationOpts.maximumRowsRead !== FEED_PAGE_SIZE
    ) {
      throw new ConvexError("Feed pages must request exactly 20 rows");
    }

    const authUser = await authComponent.safeGetAuthUser(ctx);
    if (!authUser) {
      return { page: [], isDone: true, continueCursor: "" };
    }

    const result = await ctx.db
      .query("feed")
      .withIndex("by_userId_and_createdAt_and_insertedAt_and_postId", (q) =>
        q
          .eq("userId", authUser._id)
          .gte("createdAt", args.asOf - FEED_WINDOW_MS)
          .lte("createdAt", args.asOf),
      )
      .order("desc")
      .paginate({ ...args.paginationOpts, maximumRowsRead: FEED_BATCH_SIZE });

    const seenPostIds = new Set<string>();
    const posts: Doc<"posts">[] = [];
    for (const row of result.page) {
      if (seenPostIds.has(row.postId)) {
        continue;
      }
      seenPostIds.add(row.postId);

      const post = await ctx.db.get(row.postId);
      if (!post || post.status !== "published") {
        continue;
      }
      posts.push(post);
    }

    const usernames = await usernamesForOwners(
      ctx,
      posts.map((post) => post.authorId),
    );

    const hydrated = [];
    for (const post of posts) {
      const imageUrl = post.imageStorageId
        ? await ctx.storage.getUrl(post.imageStorageId)
        : null;
      const user = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", post.authorId))
        .unique();
      const like = await ctx.db
        .query("likes")
        .withIndex("by_postId_and_userId", (q) =>
          q.eq("postId", post._id).eq("userId", authUser._id),
        )
        .unique();
      const bookmark = await ctx.db
        .query("bookmarks")
        .withIndex("by_userId_and_postId", (q) =>
          q.eq("userId", authUser._id).eq("postId", post._id),
        )
        .unique();

      hydrated.push({
        ...post,
        tags: post.tags,
        imageUrl,
        authorName: user?.displayName ?? null,
        authorUsername: usernames.get(post.authorId) ?? null,
        authorAvatarUrl: await avatarUrl(ctx, user),
        isLiked: !!like,
        isBookmarked: !!bookmark,
      });
    }

    return { ...result, page: hydrated };
  },
});

export const fanOutForPost = internalMutation({
  args: {
    postId: v.id("posts"),
    authorId: v.string(),
    paginationOpts: paginationOptsValidator,
    retryCount: v.number(),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);
    if (
      !post ||
      post.status !== "published" ||
      post.authorId !== args.authorId
    ) {
      return { done: true, processed: 0 };
    }
    const publicationTime = post.publishedAt;
    if (publicationTime === undefined) {
      return { done: true, processed: 0 };
    }
    if (publicationTime < Date.now() - FEED_WINDOW_MS) {
      return { done: true, processed: 0 };
    }

    const result = await ctx.db
      .query("follows")
      .withIndex("by_followingId", (q) => q.eq("followingId", args.authorId))
      .paginate({ ...args.paginationOpts, maximumRowsRead: FEED_BATCH_SIZE });

    for (const follower of result.page) {
      const currentFollow = await ctx.db.get(follower._id);
      if (!currentFollow) {
        continue;
      }

      const existing = await ctx.db
        .query("feed")
        .withIndex("by_userId_and_postId", (q) =>
          q.eq("userId", currentFollow.followerId).eq("postId", args.postId),
        )
        .unique();

      if (!existing) {
        await ctx.db.insert("feed", {
          userId: currentFollow.followerId,
          postId: args.postId,
          authorId: post.authorId,
          followId: currentFollow._id,
          createdAt: publicationTime,
          insertedAt: Date.now(),
        });
      } else if (existing.followId !== currentFollow._id) {
        await ctx.db.patch(existing._id, { followId: currentFollow._id });
      }
    }

    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.feed.fanOutForPost, {
        postId: args.postId,
        authorId: args.authorId,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: result.continueCursor,
        },
        retryCount: args.retryCount,
      });
      return { done: false, processed: result.page.length };
    }
    return { done: true, processed: result.page.length };
  },
});

export const backfillForFollow = internalMutation({
  args: {
    userId: v.string(),
    authorId: v.string(),
    followId: v.id("follows"),
    cutoffAt: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const follow = await ctx.db.get(args.followId);
    if (
      !follow ||
      follow.followerId !== args.userId ||
      follow.followingId !== args.authorId
    ) {
      return { done: true, processed: 0 };
    }

    const result = await ctx.db
      .query("posts")
      .withIndex("by_authorId_and_status_and_publishedAt", (q) =>
        q
          .eq("authorId", args.authorId)
          .eq("status", "published")
          .gte("publishedAt", args.cutoffAt),
      )
      .order("desc")
      .paginate({ ...args.paginationOpts, maximumRowsRead: FEED_BATCH_SIZE });

    for (const post of result.page) {
      const existing = await ctx.db
        .query("feed")
        .withIndex("by_userId_and_postId", (q) =>
          q.eq("userId", args.userId).eq("postId", post._id),
        )
        .unique();

      if (!existing) {
        await ctx.db.insert("feed", {
          userId: args.userId,
          postId: post._id,
          authorId: post.authorId,
          followId: args.followId,
          createdAt: post.publishedAt!,
          insertedAt: Date.now(),
        });
      } else if (existing.followId !== args.followId) {
        await ctx.db.patch(existing._id, { followId: args.followId });
      }
    }

    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.feed.backfillForFollow, {
        ...args,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: result.continueCursor,
        },
      });
      return { done: false, processed: result.page.length };
    }
    return { done: true, processed: result.page.length };
  },
});

export const deleteForUnfollow = internalMutation({
  args: {
    userId: v.string(),
    authorId: v.string(),
    followId: v.id("follows"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("feed")
      .withIndex("by_userId_and_authorId_and_followId_and_createdAt", (q) =>
        q
          .eq("userId", args.userId)
          .eq("authorId", args.authorId)
          .eq("followId", args.followId),
      )
      .paginate({ ...args.paginationOpts, maximumRowsRead: FEED_BATCH_SIZE });

    for (const row of result.page) {
      await ctx.db.delete(row._id);
    }

    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.feed.deleteForUnfollow, {
        ...args,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: result.continueCursor,
        },
      });
      return { done: false, processed: result.page.length };
    }
    return { done: true, processed: result.page.length };
  },
});

export const cleanupExpired = internalMutation({
  args: {
    cutoffAt: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("feed")
      .order("asc")
      .paginate({ ...args.paginationOpts, maximumRowsRead: FEED_BATCH_SIZE });

    for (const row of result.page) {
      const currentRow = await ctx.db.get(row._id);
      if (!currentRow) {
        continue;
      }

      const post = await ctx.db.get(currentRow.postId);
      if (currentRow.createdAt < args.cutoffAt || !post) {
        await ctx.db.delete(currentRow._id);
      }
    }

    if (!result.isDone) {
      await ctx.scheduler.runAfter(0, internal.feed.cleanupExpired, {
        cutoffAt: args.cutoffAt,
        paginationOpts: {
          numItems: args.paginationOpts.numItems,
          cursor: result.continueCursor,
        },
      });
      return { done: false, processed: result.page.length };
    }
    return { done: true, processed: result.page.length };
  },
});
