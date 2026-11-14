/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { register } from "@convex-dev/better-auth/test";
import { describe, expect, it } from "vitest";
import { api, components } from "./_generated/api";
import schema from "./schema";
const modules = import.meta.glob("./**/*.ts");

async function fixture() {
  const t = convexTest(schema, modules);
  register(t);
  const ids = await t.run(async (ctx) => {
    const postId = await ctx.db.insert("posts", {
      title: "A conversation",
      body: "Article",
      tags: [],
      authorId: "author",
      status: "published",
      publishedAt: 1,
      commentCount: 65,
      likeCount: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    const comments = [];
    for (let i = 0; i < 65; i++)
      comments.push(
        await ctx.db.insert("comments", {
          orderKey: `key-${String(i).padStart(4, "0")}`,
          postId,
          authorId: "reader",
          authorName: "Reader",
          body: `Comment ${i}`,
          likeCount: 0,
          createdAt: i,
        }),
      );
    return { postId, comments };
  });
  return { t, ...ids };
}

describe("focused comment destination", () => {
  it("resolves the published post cover and falls back when absent", async () => {
    const { t, postId, comments } = await fixture();
    const args = { postId, commentId: comments[0] };
    expect(
      (await t.query(api.comments.getCommentDestination, args))?.post.imageUrl,
    ).toBeNull();
    await t.run(async (ctx) => {
      const imageStorageId = await ctx.storage.store(
        new Blob(["cover"], { type: "image/png" }),
      );
      await ctx.db.patch(postId, { imageStorageId });
    });
    expect(
      (await t.query(api.comments.getCommentDestination, args))?.post.imageUrl,
    ).toEqual(expect.any(String));
  });
  it("uses the unique order key to traverse same-time replies", async () => {
    const { t, postId, comments } = await fixture();
    const replies = await t.run(async (ctx) => {
      const ids = [];
      for (let i = 0; i < 5; i++)
        ids.push(
          await ctx.db.insert("comments", {
            postId,
            authorId: "reader",
            authorName: "Reader",
            body: `Reply ${i}`,
            likeCount: 0,
            createdAt: 100,
            orderKey: `key-${4 - i}`,
            rootId: comments[0],
            replyToId: comments[0],
          }),
        );
      return ids;
    });
    const page = await t.query(api.comments.getReplyWindow, {
      postId,
      rootId: comments[0],
      anchorId: replies[2],
      direction: "after",
    });
    expect(page.page.map((c) => c._id)).toEqual([replies[1], replies[0]]);
    expect(page.page.every((c) => c.isPostAuthor === false)).toBe(true);
    const destination = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: replies[2],
    });
    expect(destination?.nearby.map((c) => c._id)).toEqual([
      replies[4],
      replies[3],
      replies[1],
      replies[0],
    ]);
  });
  it("reports whether a comment belongs to the post author", async () => {
    const { t, postId, comments } = await fixture();
    const authorReply = await t.run((ctx) =>
      ctx.db.insert("comments", {
        postId,
        authorId: "author",
        authorName: "Author",
        body: "Author reply",
        likeCount: 0,
        createdAt: 1000,
        orderKey: "key-author",
        rootId: comments[0],
        replyToId: comments[0],
      }),
    );
    const authorDestination = await t.query(
      api.comments.getCommentDestination,
      { postId, commentId: authorReply },
    );
    expect(authorDestination?.comment?.isPostAuthor).toBe(true);
    const readerDestination = await t.query(
      api.comments.getCommentDestination,
      { postId, commentId: comments[1] },
    );
    expect(readerDestination?.comment?.isPostAuthor).toBe(false);
  });
  it("uses the unique order key to traverse same-time root comments", async () => {
    const { t, postId, comments } = await fixture();
    await t.run(async (ctx) => {
      for (let i = 0; i < 5; i++)
        await ctx.db.patch(comments[i], {
          createdAt: 500,
          orderKey: `key-${4 - i}`,
        });
    });
    const destination = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: comments[2],
    });
    expect(destination?.nearby.slice(-2).map((c) => c._id)).toEqual([
      comments[1],
      comments[0],
    ]);
    expect(destination?.nearby.some((c) => c._id === comments[4])).toBe(true);
  });
  it("loads bounded reply windows before and after a direct destination", async () => {
    const { t, postId, comments } = await fixture();
    const replies = await t.run(async (ctx) => {
      const ids = [];
      for (let i = 0; i < 45; i++)
        ids.push(
          await ctx.db.insert("comments", {
            orderKey: `key-${String(i).padStart(4, "0")}`,
            postId,
            authorId: "reader",
            authorName: "Reader",
            body: `Reply ${i}`,
            likeCount: 0,
            createdAt: 100,
            rootId: comments[0],
            replyToId: comments[0],
          }),
        );
      return ids;
    });
    const before = await t.query(api.comments.getReplyWindow, {
      postId,
      rootId: comments[0],
      anchorId: replies[22],
      direction: "before",
    });
    const after = await t.query(api.comments.getReplyWindow, {
      postId,
      rootId: comments[0],
      anchorId: replies[22],
      direction: "after",
    });
    expect(before.page.map((c) => c._id)).toEqual(replies.slice(2, 22));
    expect(after.page.map((c) => c._id)).toEqual(replies.slice(23, 43));
    expect(before.hasMore).toBe(true);
    expect(after.hasMore).toBe(true);
    const destination = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: replies[22],
    });
    expect(destination).toMatchObject({
      hasEarlierReplies: true,
      hasLaterReplies: true,
      olderCount: 4,
    });
    const wrongRoot = await t.query(api.comments.getReplyWindow, {
      postId,
      rootId: comments[1],
      anchorId: replies[22],
      direction: "before",
    });
    expect(wrongRoot).toEqual({ page: [], hasMore: false });
  });
  it("returns the root when opening a reply", async () => {
    const { t, postId, comments } = await fixture();
    const replyId = await t.run((ctx) =>
      ctx.db.insert("comments", {
        orderKey: crypto.randomUUID(),
        postId,
        authorId: "reply-author",
        authorName: "Reply",
        body: "Reply text",
        likeCount: 0,
        createdAt: 99,
        rootId: comments[0],
        replyToId: comments[0],
      }),
    );
    const result = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: replyId,
    });
    expect(result?.comment?._id).toBe(replyId);
    expect(result?.root?._id).toBe(comments[0]);
  });

  it("returns reply neighbors with equal timestamps in stable order", async () => {
    const { t, postId, comments } = await fixture();
    const replies = await t.run(async (ctx) => {
      const ids = [];
      for (let i = 0; i < 7; i++)
        ids.push(
          await ctx.db.insert("comments", {
            orderKey: `key-${String(i).padStart(4, "0")}`,
            postId,
            authorId: "reader",
            authorName: "Reader",
            body: `Reply ${i}`,
            likeCount: 0,
            createdAt: 100,
            rootId: comments[0],
            replyToId: comments[0],
          }),
        );
      return ids;
    });
    const result = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: replies[3],
    });
    expect(result?.nearby.map((comment) => comment._id)).toEqual([
      replies[0],
      replies[1],
      replies[2],
      replies[4],
      replies[5],
      replies[6],
    ]);
  });

  it("orders equal timestamp root neighbors around the selected root", async () => {
    const { t, postId, comments } = await fixture();
    await t.run(async (ctx) => {
      for (const id of comments) await ctx.db.patch(id, { createdAt: 100 });
    });
    const result = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: comments[10],
    });
    expect(result?.nearby.map((comment) => comment._id)).toEqual(
      comments.slice(6, 10).concat(comments.slice(11, 15)),
    );
  });
  it("returns the public conversation and bounded nearby comments without an identity", async () => {
    const { t, postId, comments } = await fixture();
    const result = await t.query(api.comments.getCommentDestination, {
      postId,
      commentId: comments[10],
    });
    expect(result?.post.title).toBe("A conversation");
    expect(result?.comment?._id).toBe(comments[10]);
    expect(result?.nearby).toHaveLength(8);
    expect(result?.nearby.map((c) => c.body)).toEqual([
      "Comment 6",
      "Comment 7",
      "Comment 8",
      "Comment 9",
      "Comment 11",
      "Comment 12",
      "Comment 13",
      "Comment 14",
    ]);
    expect(result?.comment?.isLiked).toBe(false);
    expect(result?.nearby.every((comment) => comment.isLiked === false)).toBe(
      true,
    );
  });
  it("returns a missing-comment state without exposing a different post's comment", async () => {
    const { t, postId, comments } = await fixture();
    const otherPost = await t.run(async (ctx) => {
      const post = await ctx.db.get(postId);
      const { _id, _creationTime, ...fields } = post!;
      void _id;
      void _creationTime;
      return ctx.db.insert("posts", fields);
    });
    const result = await t.query(api.comments.getCommentDestination, {
      postId: otherPost,
      commentId: comments[0],
    });
    expect(result?.comment).toBeNull();
    expect(result?.nearby).toEqual([]);
    await t.run((ctx) => ctx.db.delete(comments[0]));
    expect(
      (
        await t.query(api.comments.getCommentDestination, {
          postId,
          commentId: comments[0],
        })
      )?.comment,
    ).toBeNull();
  });
  it("hides draft and deleted posts", async () => {
    const { t, postId, comments } = await fixture();
    await t.run((ctx) => ctx.db.patch(postId, { status: "draft" }));
    expect(
      await t.query(api.comments.getCommentDestination, {
        postId,
        commentId: comments[0],
      }),
    ).toBeNull();
    await t.run((ctx) => ctx.db.delete(postId));
    expect(
      await t.query(api.comments.getCommentDestination, {
        postId,
        commentId: comments[0],
      }),
    ).toBeNull();
  });
});

async function createAuthenticatedTestUser(
  t: ReturnType<typeof convexTest>,
  email: string,
) {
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

it("returns viewer-specific likes and accepts malformed deep links safely", async () => {
  const { t, postId, comments } = await fixture();
  const identity = await createAuthenticatedTestUser(
    t,
    "focused-comments@example.test",
  );
  await t.run((ctx) =>
    ctx.db.insert("commentLikes", {
      commentId: comments[0],
      userId: identity.subject,
      createdAt: 1,
    }),
  );
  expect(
    (
      await t.withIdentity(identity).query(api.comments.getCommentDestination, {
        postId,
        commentId: comments[0],
      })
    )?.comment?.isLiked,
  ).toBe(true);
  expect(
    (
      await t.query(api.comments.getCommentDestination, {
        postId,
        commentId: comments[0],
      })
    )?.comment?.isLiked,
  ).toBe(false);
  expect(
    await t.query(api.comments.getCommentDestination, {
      postId: "invalid",
      commentId: "invalid",
    }),
  ).toBeNull();
  expect(
    (
      await t.query(api.comments.getCommentDestination, {
        postId,
        commentId: "invalid",
      })
    )?.comment,
  ).toBeNull();
});
