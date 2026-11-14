/**
 * Unit tests for Convex comment queries and mutations.
 * Covers auth rejection, body validation, denormalized commentCount increment,
 * pagination shape, and explicit createdAt timestamps.
 */

/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { register } from "@convex-dev/better-auth/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { describe, expect, it, vi } from "vitest";
import { api, components } from "./_generated/api";
import { getDiscoverPostBySourceId } from "./discoverProjection";
import { applyMarkRead } from "./notifications";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function createAuthenticatedTestUser(
  t: ReturnType<typeof convexTest>,
  email: string,
) {
  register(t);
  registerRateLimiter(t);
  return await t.run(async (ctx) => {
    const now = Date.now();
    const user = await ctx.runMutation(components.betterAuth.adapter.create, {
      input: {
        model: "user",
        data: {
          name: "Commenter",
          email,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    });
    const session = await ctx.runMutation(
      components.betterAuth.adapter.create,
      {
        input: {
          model: "session",
          data: {
            userId: user._id,
            token: `session-${email}`,
            expiresAt: now + 60_000,
            createdAt: now,
            updatedAt: now,
          },
        },
      },
    );
    return { subject: user._id, sessionId: session._id };
  });
}

describe("comments functions", () => {
  it("handles a dismissed notification before comment cleanup runs", async () => {
    vi.useFakeTimers();
    try {
      const t = convexTest(schema, modules);
      const identity = await createAuthenticatedTestUser(
        t,
        "dismiss-race@example.com",
      );
      const { commentId, notificationId } = await t.run(async (ctx) => {
        const postId = await ctx.db.insert("posts", {
          title: "Post",
          body: "Body",
          tags: [],
          authorId: identity.subject,
          status: "published",
          commentCount: 1,
          likeCount: 0,
          createdAt: 1,
          updatedAt: 1,
        });
        const commentId = await ctx.db.insert("comments", {
          postId,
          orderKey: "test-key",
          authorId: identity.subject,
          authorName: "Owner",
          body: "Comment",
          likeCount: 1,
          createdAt: 1,
        });
        await ctx.db.insert("users", {
          userId: identity.subject,
          displayName: "Owner",
          publishedPostCount: 1,
          unreadNotificationCount: 1,
          createdAt: 1,
        });
        const notificationId = await ctx.db.insert("notifications", {
          type: "comment_like",
          dedupeKey: `comment_like:${commentId}`,
          postId,
          commentId,
          recipientId: identity.subject,
          actorId: "reader",
          createdAt: 1,
        });
        return { commentId, notificationId };
      });
      await t
        .withIdentity(identity)
        .mutation(api.comments.deleteComment, { commentId });
      await t
        .withIdentity(identity)
        .mutation(api.notifications.dismiss, { notificationId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      const recipient = await t.run((ctx) =>
        ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
          .unique(),
      );
      expect(recipient?.unreadNotificationCount).toBe(0);
      expect(
        await t.run((ctx) => ctx.db.query("notifications").collect()),
      ).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
  it("retains a deleted root while replies exist and hides it after the last reply is deleted", async () => {
    vi.useFakeTimers();
    try {
      const t = convexTest(schema, modules);
      const identity = await createAuthenticatedTestUser(
        t,
        "root-delete@example.com",
      );
      const { postId, rootId } = await t.run(async (ctx) => {
        const postId = await ctx.db.insert("posts", {
          title: "Post",
          body: "Body",
          tags: [],
          authorId: identity.subject,
          status: "published",
          commentCount: 1,
          likeCount: 0,
          createdAt: 1,
          updatedAt: 1,
        });
        const rootId = await ctx.db.insert("comments", {
          orderKey: crypto.randomUUID(),
          postId,
          authorId: identity.subject,
          authorName: "Reader",
          body: "Question",
          likeCount: 0,
          createdAt: 1,
        });
        return { postId, rootId };
      });
      const reply = await t
        .withIdentity(identity)
        .mutation(api.comments.createComment, {
          postId,
          replyToId: rootId,
          body: "Answer",
        });
      await t
        .withIdentity(identity)
        .mutation(api.comments.deleteComment, { commentId: rootId });
      const roots = await t.query(api.comments.getCommentsByPostId, {
        postId,
        paginationOpts: { numItems: 20, cursor: null },
      });
      expect(roots.page[0]).toMatchObject({
        _id: rootId,
        authorName: "",
        deletedAt: expect.any(Number),
        replyCount: 1,
      });
      await t
        .withIdentity(identity)
        .mutation(api.comments.deleteComment, { commentId: reply });
      const empty = await t.query(api.comments.getCommentsByPostId, {
        postId,
        paginationOpts: { numItems: 20, cursor: null },
      });
      expect(empty.page).toEqual([]);
      expect((await t.run((ctx) => ctx.db.get(postId)))?.commentCount).toBe(0);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
    } finally {
      vi.useRealTimers();
    }
  });
  it("resolves the authenticated commenter even without a profile", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "no-profile@example.com",
    );
    expect(await t.query(api.comments.getViewerId, {})).toBeNull();
    expect(
      await t.withIdentity(identity).query(api.comments.getViewerId, {}),
    ).toBe(identity.subject);
  });
  it("marks only the post author's comments with isPostAuthor", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Post",
        body: "Body",
        tags: [],
        authorId: "author",
        status: "published",
        commentCount: 5,
        likeCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      await ctx.db.insert("users", {
        userId: "author",
        displayName: "Author",
        publishedPostCount: 1,
        unreadNotificationCount: 0,
        createdAt: 1,
      });
      await ctx.db.insert("users", {
        userId: "reader",
        displayName: "Reader",
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: 1,
      });
      const authorRoot = await ctx.db.insert("comments", {
        postId,
        authorId: "author",
        authorName: "Author",
        body: "Author root",
        likeCount: 0,
        createdAt: 1,
        orderKey: "a",
      });
      const readerRoot = await ctx.db.insert("comments", {
        postId,
        authorId: "reader",
        authorName: "Reader",
        body: "Reader root",
        likeCount: 0,
        createdAt: 2,
        orderKey: "b",
      });
      const authorReply = await ctx.db.insert("comments", {
        postId,
        authorId: "author",
        authorName: "Author",
        body: "Author reply",
        likeCount: 0,
        createdAt: 3,
        orderKey: "c",
        rootId: readerRoot,
        replyToId: readerRoot,
      });
      const readerReply = await ctx.db.insert("comments", {
        postId,
        authorId: "reader",
        authorName: "Reader",
        body: "Reader reply",
        likeCount: 0,
        createdAt: 4,
        orderKey: "d",
        rootId: authorRoot,
        replyToId: authorRoot,
      });
      const deletedAuthor = await ctx.db.insert("comments", {
        postId,
        authorId: "author",
        authorName: "Author",
        body: "Deleted author root",
        likeCount: 0,
        createdAt: 5,
        orderKey: "e",
        deletedAt: 6,
      });
      return {
        postId,
        authorRoot,
        readerRoot,
        authorReply,
        readerReply,
        deletedAuthor,
      };
    });

    const roots = await t.query(api.comments.getCommentsByPostId, {
      postId: ids.postId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    const rootById = new Map(
      roots.page.map((comment) => [comment._id, comment]),
    );
    expect(rootById.get(ids.authorRoot)?.isPostAuthor).toBe(true);
    expect(rootById.get(ids.readerRoot)?.isPostAuthor).toBe(false);
    expect(rootById.get(ids.deletedAuthor)?.isPostAuthor).toBe(false);

    const authorReplies = await t.query(api.comments.getReplies, {
      postId: ids.postId,
      rootId: ids.authorRoot,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      authorReplies.page.map((comment) => [comment._id, comment.isPostAuthor]),
    ).toEqual([[ids.readerReply, false]]);

    const readerReplies = await t.query(api.comments.getReplies, {
      postId: ids.postId,
      rootId: ids.readerRoot,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      readerReplies.page.map((comment) => [comment._id, comment.isPostAuthor]),
    ).toEqual([[ids.authorReply, true]]);
  });
  it("cleans deleted comment notifications and unread counts once", async () => {
    vi.useFakeTimers();
    try {
      const t = convexTest(schema, modules);
      const identity = await createAuthenticatedTestUser(
        t,
        "delete@example.com",
      );
      const postId = await t.run(async (ctx) => {
        await ctx.db.insert("users", {
          userId: "author",
          displayName: "Author",
          publishedPostCount: 1,
          unreadNotificationCount: 0,
          createdAt: 1,
        });
        return ctx.db.insert("posts", {
          title: "Post",
          body: "Body",
          tags: [],
          authorId: "author",
          status: "published",
          commentCount: 0,
          likeCount: 0,
          createdAt: 1,
          updatedAt: 1,
        });
      });
      const commentId = await t
        .withIdentity(identity)
        .mutation(api.comments.createComment, { postId, body: "Hello there" });
      await t.run(async (ctx) => {
        const recipient = await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", "author"))
          .unique();
        await ctx.db.patch(recipient!._id, { unreadNotificationCount: 121 });
        for (let i = 0; i < 120; i++) {
          await ctx.db.insert("commentLikes", {
            commentId,
            userId: `liker-${i}`,
            createdAt: 1,
          });
          await ctx.db.insert("notifications", {
            recipientId: "author",
            actorId: `liker-${i}`,
            type: "comment_like",
            dedupeKey: `comment_like:${commentId}`,
            postId,
            commentId,
            createdAt: 1,
          });
        }
      });
      await t
        .withIdentity(identity)
        .mutation(api.comments.deleteComment, { commentId });
      await t.run(async (ctx) => {
        const notification = await ctx.db
          .query("notifications")
          .withIndex("by_commentId", (q) => q.eq("commentId", commentId))
          .first();
        await applyMarkRead(ctx, "author", notification!._id, Date.now());
      });
      await t
        .withIdentity(identity)
        .mutation(api.comments.deleteComment, { commentId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      const result = await t.run(async (ctx) => ({
        notifications: await ctx.db.query("notifications").collect(),
        user: await ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", "author"))
          .unique(),
      }));
      expect(result.notifications).toEqual([]);
      expect(result.user?.unreadNotificationCount).toBe(0);
      expect(
        await t.run((ctx) =>
          ctx.db
            .query("commentLikes")
            .withIndex("by_commentId_and_userId", (q) =>
              q.eq("commentId", commentId),
            )
            .collect(),
        ),
      ).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
  it("limits rapid comment creation per user", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(t, "limit@example.com");
    const postId = await t.run((ctx) =>
      ctx.db.insert("posts", {
        title: "Thread",
        body: "Body",
        tags: [],
        authorId: "author",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    for (let i = 0; i < 5; i++) {
      await t
        .withIdentity(identity)
        .mutation(api.comments.createComment, { postId, body: `Message ${i}` });
    }
    await expect(
      t.withIdentity(identity).mutation(api.comments.createComment, {
        postId,
        body: "Sixth message",
      }),
    ).rejects.toThrow("too quickly");
    expect((await t.run((ctx) => ctx.db.get(postId)))?.commentCount).toBe(5);
  });
  it("returns empty page when post has no comments", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "No comments",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("hides comments for a draft post", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Draft",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-2",
        authorName: "Alice",
        body: "Hidden",
        likeCount: 0,
        createdAt: Date.now(),
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("returns paginated comments ordered newest-first", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "With comments",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-3",
        authorName: "Bob",
        body: "Newer",
        likeCount: 0,
        createdAt: 2000,
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-2",
        authorName: "Alice",
        body: "Older",
        likeCount: 0,
        createdAt: 1000,
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toHaveLength(2);
    expect(result.page[0].body).toBe("Newer");
    expect(result.page[1].body).toBe("Older");
    expect(result.isDone).toBe(true);
  });

  it.each([0, 21, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects an invalid comments page size of %s",
    async (numItems) => {
      const t = convexTest(schema, modules);

      const postId = await t.run(async (ctx) => {
        return await ctx.db.insert("posts", {
          title: "Pagination target",
          body: "Body.",
          tags: [],
          authorId: "user-1",
          status: "published",
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      });

      await expect(
        t.query(api.comments.getCommentsByPostId, {
          postId,
          paginationOpts: { numItems, cursor: null },
        }),
      ).rejects.toThrow("Page size must be a safe integer between 1 and 20.");
    },
  );

  it("rejects comments pagination scans above the server cap", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Pagination target",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    await expect(
      t.query(api.comments.getCommentsByPostId, {
        postId,
        paginationOpts: { numItems: 20, maximumRowsRead: 21, cursor: null },
      }),
    ).rejects.toThrow("rows");
  });

  it("respects pagination limit", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Many comments",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      for (let i = 0; i < 5; i++) {
        await ctx.db.insert("comments", {
          orderKey: crypto.randomUUID(),
          postId: id,
          authorId: `user-${i}`,
          authorName: `User ${i}`,
          likeCount: 0,
          body: `Comment ${i}`,
          createdAt: 1000 + i,
        });
      }
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 2, cursor: null },
    });

    expect(result.page).toHaveLength(2);
    expect(result.isDone).toBe(false);
    expect(result.continueCursor).toBeDefined();
  });

  it("rejects createComment when unauthenticated", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Target post",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    await expect(
      t.mutation(api.comments.createComment, {
        body: "A valid comment body.",
        postId,
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("updates a projected post's comment count for an authenticated commenter", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Projected comment target",
        body: "Body.",
        tags: [],
        authorId: "author-1",
        status: "published",
        publishedAt: 1,
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      await ctx.db.insert("discoverPosts", {
        postId,
        title: "Projected comment target",
        bodyText: "Body.",
        authorId: "author-1",
        authorName: "Author",
        tags: [],
        publishedAt: 1,
        commentCount: 0,
        likeCount: 0,
      });
      return postId;
    });
    const identity = await createAuthenticatedTestUser(
      t,
      "commenter@example.com",
    );

    await expect(
      t.withIdentity(identity).mutation(api.comments.createComment, {
        body: "A valid comment body.",
        postId,
      }),
    ).resolves.toBeDefined();

    await expect(
      t.run(async (ctx) => getDiscoverPostBySourceId(ctx, postId)),
    ).resolves.toMatchObject({ commentCount: 1, likeCount: 0 });
  });

  it.each([NaN, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects createComment with a corrupted source counter of %s before writes",
    async (commentCount) => {
      const t = convexTest(schema, modules);
      const identity = await createAuthenticatedTestUser(
        t,
        `corrupted-comment-count-${String(commentCount)}@example.com`,
      );
      const postId = await t.run(async (ctx) => {
        const postId = await ctx.db.insert("posts", {
          title: "Corrupted comment count target",
          body: "Body.",
          tags: [],
          authorId: "author-1",
          status: "published",
          publishedAt: 1,
          commentCount,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: 1,
          updatedAt: 1,
        });
        await ctx.db.insert("discoverPosts", {
          postId,
          title: "Corrupted comment count target",
          bodyText: "Body.",
          authorId: "author-1",
          authorName: "Author",
          tags: [],
          publishedAt: 1,
          commentCount: 0,
          likeCount: 0,
        });
        return postId;
      });

      await expect(
        t.withIdentity(identity).mutation(api.comments.createComment, {
          body: "A valid comment body.",
          postId,
        }),
      ).rejects.toThrow("Comment count is corrupted.");

      const state = await t.run(async (ctx) => {
        return {
          comments: await ctx.db
            .query("comments")
            .withIndex("by_postId_and_createdAt", (q) => q.eq("postId", postId))
            .take(1),
          post: await ctx.db.get(postId),
          projection: await getDiscoverPostBySourceId(ctx, postId),
        };
      });
      expect(state.comments).toEqual([]);
      expect(state.post?.commentCount).toBe(commentCount);
      expect(state.projection?.commentCount).toBe(0);
    },
  );

  it("rejects createComment when incrementing would exceed the safe integer limit", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "max-comment-count@example.com",
    );
    const postId = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Maximum comment count target",
        body: "Body.",
        tags: [],
        authorId: "author-1",
        status: "published",
        publishedAt: 1,
        commentCount: Number.MAX_SAFE_INTEGER,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      await ctx.db.insert("discoverPosts", {
        postId,
        title: "Maximum comment count target",
        bodyText: "Body.",
        authorId: "author-1",
        authorName: "Author",
        tags: [],
        publishedAt: 1,
        commentCount: Number.MAX_SAFE_INTEGER,
        likeCount: 0,
      });
      return postId;
    });

    await expect(
      t.withIdentity(identity).mutation(api.comments.createComment, {
        body: "A valid comment body.",
        postId,
      }),
    ).rejects.toThrow("Comment count cannot exceed Number.MAX_SAFE_INTEGER.");

    const state = await t.run(async (ctx) => {
      return {
        comments: await ctx.db
          .query("comments")
          .withIndex("by_postId_and_createdAt", (q) => q.eq("postId", postId))
          .take(1),
        post: await ctx.db.get(postId),
        projection: await getDiscoverPostBySourceId(ctx, postId),
      };
    });
    expect(state.comments).toEqual([]);
    expect(state.post?.commentCount).toBe(Number.MAX_SAFE_INTEGER);
    expect(state.projection?.commentCount).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("uses the current author name and avatar in comment results", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Avatar test",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("users", {
        userId: "user-2",
        displayName: "Alice",
        email: "alice@example.com",
        avatarUrl: "https://example.com/alice.png",
        bio: "",
        followerCount: 0,
        followingCount: 0,
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-2",
        authorName: "Previous name",
        body: "Great post!",
        likeCount: 0,
        createdAt: 1000,
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].authorName).toBe("Alice");
    expect(result.page[0].authorAvatarUrl).toBe(
      "https://example.com/alice.png",
    );
  });

  it("returns null authorAvatarUrl when user has no users record", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "No user record",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "unknown-user",
        authorName: "Ghost",
        body: "Orphan comment",
        likeCount: 0,
        createdAt: 1000,
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].authorAvatarUrl).toBeNull();
    expect(result.page[0].authorName).toBe("Unknown");
  });

  it("getCommentsByPostId returns isLiked false and the stored likeCount", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Like default",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-2",
        authorName: "Alice",
        body: "Old comment without likeCount field.",
        likeCount: 0,
        createdAt: 1000,
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].isLiked).toBe(false);
    expect(result.page[0].likeCount).toBe(0);
  });

  it("getCommentsByPostId surfaces stored denormalized likeCount for unauthenticated callers", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Stored count",
        body: "Body.",
        tags: [],
        authorId: "user-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId: id,
        authorId: "user-2",
        authorName: "Alice",
        body: "Liked comment.",
        likeCount: 3,
        createdAt: 1000,
      });
      return id;
    });

    const result = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].likeCount).toBe(3);
    expect(result.page[0].isLiked).toBe(false);
  });

  it("notifies the post author with one row per comment", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "commenter@example.com",
    );
    const postId = await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: "author-1",
        displayName: "Author",
        publishedPostCount: 1,
        unreadNotificationCount: 0,
        createdAt: 1,
      });
      return await ctx.db.insert("posts", {
        title: "Target",
        body: "Body.",
        tags: [],
        authorId: "author-1",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
    });

    await t
      .withIdentity(identity)
      .mutation(api.comments.createComment, { postId, body: "First" });
    await t
      .withIdentity(identity)
      .mutation(api.comments.createComment, { postId, body: "Second" });

    const rows = await t.run((ctx) => ctx.db.query("notifications").collect());
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).toMatchObject({
        recipientId: "author-1",
        actorId: identity.subject,
        type: "comment",
        postId,
      });
    }
  });

  it("notifies the author of the message being replied to", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(t, "reply@example.com");
    const { postId, rootId } = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Thread",
        body: "Body",
        tags: [],
        authorId: "post-author",
        status: "published",
        commentCount: 1,
        likeCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const rootId = await ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId,
        authorId: "reader",
        authorName: "Reader",
        body: "Question",
        likeCount: 0,
        createdAt: 1,
      });
      return { postId, rootId };
    });
    const replyId = await t
      .withIdentity(identity)
      .mutation(api.comments.createComment, {
        postId,
        body: "An answer",
        replyToId: rootId,
      });
    await t.withIdentity(identity).mutation(api.comments.editComment, {
      commentId: replyId,
      body: "Corrected answer",
    });
    await expect(
      t.withIdentity(identity).mutation(api.comments.editComment, {
        commentId: rootId,
        body: "Not mine",
      }),
    ).rejects.toThrow("Comment unavailable");
    expect(await t.run((ctx) => ctx.db.get(replyId))).toMatchObject({
      body: "Corrected answer",
      editedAt: expect.any(Number),
    });
    const state = await t.run(async (ctx) => ({
      reply: await ctx.db.get(replyId),
      notifications: await ctx.db.query("notifications").collect(),
      post: await ctx.db.get(postId),
    }));
    expect(state.reply).toMatchObject({ rootId, replyToId: rootId });
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0]).toMatchObject({
      recipientId: "reader",
      commentId: replyId,
    });
    expect(state.post?.commentCount).toBe(2);
    expect(await t.run((ctx) => ctx.db.get(rootId))).toMatchObject({
      replyCount: 1,
    });
    const roots = await t.query(api.comments.getCommentsByPostId, {
      postId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(roots.page.map((comment) => comment._id)).toEqual([rootId]);
    const secondId = await t
      .withIdentity(identity)
      .mutation(api.comments.createComment, {
        postId,
        body: "Another answer",
        replyToId: replyId,
      });
    expect(await t.run((ctx) => ctx.db.get(secondId))).toMatchObject({
      rootId,
      replyToId: replyId,
    });
    expect(await t.run((ctx) => ctx.db.get(rootId))).toMatchObject({
      replyCount: 2,
    });
    const replies = await t.query(api.comments.getReplies, {
      postId,
      rootId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(replies.page[1]).toMatchObject({ replyTargetName: "Unknown" });
    expect(replies.page.map((comment) => comment._id)).toEqual([
      replyId,
      secondId,
    ]);
    expect(
      await t.run((ctx) => ctx.db.query("notifications").collect()),
    ).toHaveLength(1);
    const otherPost = await t.run((ctx) =>
      ctx.db.insert("posts", {
        title: "Other",
        body: "Body",
        tags: [],
        authorId: "other",
        status: "published",
        commentCount: 0,
        likeCount: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    await expect(
      t.withIdentity(identity).mutation(api.comments.createComment, {
        postId: otherPost,
        body: "Wrong post",
        replyToId: rootId,
      }),
    ).rejects.toThrow("Reply target is unavailable");
    await t.withIdentity(identity).mutation(api.comments.deleteComment, {
      commentId: replyId,
    });
    const deleted = await t.run((ctx) => ctx.db.get(replyId));
    expect(deleted?.deletedAt).toEqual(expect.any(Number));
    expect(deleted?.body).toBe("");
    const afterDeletion = await t.query(api.comments.getReplies, {
      postId,
      rootId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(afterDeletion.page[0]).toMatchObject({
      authorName: "",
      authorId: "",
      authorUsername: null,
      authorAvatarUrl: null,
    });
    expect((await t.run((ctx) => ctx.db.get(postId)))?.commentCount).toBe(2);
    expect((await t.run((ctx) => ctx.db.get(rootId)))?.replyCount).toBe(1);
    await t
      .withIdentity(identity)
      .mutation(api.comments.deleteComment, { commentId: secondId });
    const remainingReplies = await t.query(api.comments.getReplies, {
      postId,
      rootId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(remainingReplies.page).toEqual([]);
    await expect(
      t.withIdentity(identity).mutation(api.comments.createComment, {
        postId,
        body: "Reply to deleted",
        replyToId: replyId,
      }),
    ).rejects.toThrow("Reply target is unavailable");
  });

  it("does not notify an author who comments on their own post", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "self-commenter@example.com",
    );
    const postId = await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: identity.subject,
        displayName: "Self",
        publishedPostCount: 1,
        unreadNotificationCount: 0,
        createdAt: 1,
      });
      return await ctx.db.insert("posts", {
        title: "Own",
        body: "Body.",
        tags: [],
        authorId: identity.subject,
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
    });

    await t
      .withIdentity(identity)
      .mutation(api.comments.createComment, { postId, body: "Mine" });

    expect(
      await t.run((ctx) => ctx.db.query("notifications").collect()),
    ).toHaveLength(0);
    const author = await t.run((ctx) =>
      ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
        .unique(),
    );
    expect(author?.unreadNotificationCount).toBe(0);
  });
});
