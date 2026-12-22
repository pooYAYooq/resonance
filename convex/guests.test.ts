/// <reference types="vite/client" />
import { storeTestImage } from "./testUtils/storage";
import { GUEST_UPLOAD_LIMIT } from "./guestUploads";
import { register as registerBetterAuth } from "@convex-dev/better-auth/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, components, internal } from "./_generated/api";
import { createAuth, authComponent, GUEST_SESSION_TTL_MS } from "./auth";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
function setup() {
  const t = convexTest(schema, modules);
  registerBetterAuth(t);
  registerRateLimiter(t);
  return t;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("GUEST_ACCESS", "true");
  vi.stubEnv("SITE_URL", "https://example.com");
  vi.stubEnv("CONVEX_SITE_URL", "https://example.convex.site");
  vi.stubEnv(
    "BETTER_AUTH_SECRET",
    "a-secret-used-only-for-local-tests-123456789",
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
async function signIn(t: ReturnType<typeof setup>) {
  return t.run(
    async (ctx) =>
      (await createAuth(ctx).api.signInAnonymous({ headers: new Headers() }))
        .user.id,
  );
}
it("creates a guest and removes drafts, comments, sessions and profile after expiry", async () => {
  const t = setup();
  const userId = await signIn(t);
  expect(await t.query(internal.guests.listGuests, {})).toMatchObject([
    { userId },
  ]);
  const before = await t.run((ctx) => ctx.db.query("usernameClaims").unique());
  expect(before?.ownerUserId).toBe(userId);
  const now = Date.now();
  const postId = await t.run(async (ctx) => {
    const fields = {
      body: "Example",
      title: "Test",
      tags: [],
      createdAt: now,
      updatedAt: now,
      likeCount: 0,
      commentCount: 0,
    };
    await ctx.db.insert("posts", {
      ...fields,
      status: "draft",
      authorId: userId,
    });
    const postId = await ctx.db.insert("posts", {
      ...fields,
      status: "published",
      publishedAt: now,
      authorId: "other",
      commentCount: 1,
    });
    await ctx.db.insert("comments", {
      postId,
      authorId: userId,
      body: "remove",
      authorName: "Guest",
      createdAt: now,
      likeCount: 0,
      orderKey: "a",
    });
    return postId;
  });
  await t.mutation(internal.guests.discardExpired, {});
  expect(await t.query(internal.guests.listGuests, {})).toHaveLength(1);
  vi.setSystemTime(now + GUEST_SESSION_TTL_MS + 1);
  await t.mutation(internal.guests.discardExpired, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.query(internal.guests.listGuests, {})).toEqual([]);
  await t.run(async (ctx) => {
    expect(await authComponent.getAnyUserById(ctx, userId)).toBeNull();
    expect(
      await authComponent
        .adapter(ctx)({})
        .findOne({
          model: "session",
          where: [{ field: "userId", value: userId }],
        }),
    ).toBeNull();
    expect(await ctx.db.query("usernameClaims").collect()).toEqual([]);
    expect(await ctx.db.query("users").collect()).toHaveLength(0);
    expect(await ctx.db.query("posts").collect()).toMatchObject([
      { _id: postId, commentCount: 0 },
    ]);
    expect((await ctx.db.query("comments").first())?.body).toBe("");
  });
});
it("blocks disabled guest entry", async () => {
  vi.stubEnv("GUEST_ACCESS", "false");
  await expect(signIn(setup())).rejects.toThrow();
});
it("manual discard removes a published post and leaves a permanent account intact", async () => {
  const t = setup();
  const userId = await signIn(t);
  const permanent = await t.run(async (ctx) => {
    const now = Date.now();
    const account = await authComponent
      .adapter(ctx)({})
      .create({
        model: "user",
        data: {
          name: "Writer",
          email: "writer@example.org",
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      });
    const profile = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    await ctx.db.patch(profile!._id, { publishedPostCount: 1 });
    await ctx.db.insert("stats", { totalPosts: 1 });
    await ctx.db.insert("posts", {
      authorId: userId,
      status: "published",
      publishedAt: now,
      body: "Remove this",
      title: "Test",
      tags: [],
      createdAt: now,
      updatedAt: now,
      likeCount: 0,
      commentCount: 0,
    });
    return account.id;
  });
  await t.mutation(internal.guests.discardGuest, { userId: permanent });
  await t.mutation(internal.guests.discardGuest, { userId });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.mutation(internal.guests.discardGuest, { userId });
  await t.run(async (ctx) => {
    expect(await ctx.db.query("posts").collect()).toEqual([]);
    expect(await ctx.db.query("users").collect()).toMatchObject([
      { userId: permanent },
    ]);
    expect(await authComponent.getAnyUserById(ctx, permanent)).toBeTruthy();
    expect(await authComponent.getAnyUserById(ctx, userId)).toBeNull();
    expect(
      await authComponent
        .adapter(ctx)({})
        .findOne({
          model: "session",
          where: [{ field: "userId", value: userId }],
        }),
    ).toBeNull();
  });
});

it("releases guest media holds so post cleanup can delete stored files", async () => {
  const t = setup();
  const userId = await signIn(t);
  const now = Date.now();
  const storageId = await t.run((ctx) => storeTestImage(ctx));
  await t.run(async (ctx) => {
    await ctx.db.insert("sessionMediaClaims", {
      userId,
      sessionId: "new:new",
      storageId,
      createdAt: now,
      renewedAt: now,
      expiresAt: now + 60 * 60 * 1000,
    });
    const profile = await ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    await ctx.db.patch(profile!._id, { publishedPostCount: 1 });
    await ctx.db.insert("stats", { totalPosts: 1 });
    await ctx.db.insert("posts", {
      authorId: userId,
      status: "published",
      publishedAt: now,
      body: "Remove this",
      title: "Test",
      tags: [],
      createdAt: now,
      updatedAt: now,
      likeCount: 0,
      commentCount: 0,
      imageStorageId: storageId,
    });
  });
  await t.mutation(internal.guests.discardGuest, { userId });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.run(async (ctx) => {
    expect(await ctx.db.query("sessionMediaClaims").collect()).toEqual([]);
    expect(await ctx.db.system.get("_storage", storageId)).toBeNull();
  });
});

it("rejects guest username claims and releases the generated name on manual discard", async () => {
  const t = setup();
  const userId = await signIn(t);
  const session = await t.run((ctx) =>
    ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "session",
      where: [{ field: "userId", value: userId }],
    }),
  );
  const guest = t.withIdentity({ subject: userId, sessionId: session!._id });
  expect(await guest.query(api.profiles.getEditorProfile, {})).toMatchObject({
    isGuest: true,
  });
  await expect(
    guest.mutation(api.usernames.claimUsername, {
      username: "guest_choice",
      expectedRevision: 1,
    }),
  ).rejects.toThrow(/registered accounts/);
  expect(
    await t.run((ctx) => ctx.db.query("usernameClaims").collect()),
  ).toHaveLength(1);
  await t.mutation(internal.guests.discardGuest, { userId });
  expect(
    await t.run((ctx) => ctx.db.query("usernameClaims").collect()),
  ).toEqual([]);
});

it("deduplicates expiry sweeps and recovers cancelled work", async () => {
  const t = setup();
  await signIn(t);
  vi.setSystemTime(Date.now() + GUEST_SESSION_TTL_MS + 1);
  const sweep = async () => {
    await t.mutation(internal.guests.discardExpired, {});
    return t.run(
      async (ctx) =>
        (await ctx.db.query("guestAccounts").unique())!.cleanupJob!,
    );
  };
  const first = await sweep();
  expect(await sweep()).toEqual(first);
  await t.run((ctx) => ctx.scheduler.cancel(first));
  expect(await sweep()).not.toEqual(first);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.query(internal.guests.listGuests, {})).toEqual([]);
});

it("shares guest capacity across uploads, reconciles retries once and masks the generated email", async () => {
  const t = setup();
  const userId = await signIn(t);
  const session = await t.run((ctx) =>
    ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "session",
      where: [{ field: "userId", value: userId }],
    }),
  );
  const guest = t.withIdentity({ subject: userId, sessionId: session!._id });
  const viewer = await guest.query(api.users.getCurrentUser, {});
  expect(viewer?.guestExpiresAt).toBeGreaterThan(Date.now());
  expect(viewer?.email).toBeUndefined();
  expect(
    (await guest.query(api.profiles.getEditorProfile, {}))?.email,
  ).toBeNull();
  const create = () =>
    guest.mutation(api.pendingUploads.createPendingUpload, {});
  const first = await create();
  await create();
  await expect(create()).rejects.toThrow(/limit reached/);
  const header = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer;
  const storageId = await t.run((ctx) =>
    storeTestImage(ctx, new Blob([header], { type: "image/png" })),
  );
  vi.setSystemTime(Date.now() + 100);
  for (let i = 0; i < 2; i++)
    expect(
      await guest.mutation(
        internal.pendingUploads.finalizePendingUploadRecord,
        { sessionId: first.sessionId, storageId, header },
      ),
    ).toEqual({ accepted: true });
  const usage = () =>
    t.run(
      async (ctx) =>
        (await ctx.db.query("guestAccounts").unique())!.uploadedBytes,
    );
  expect(await usage()).toBe(GUEST_UPLOAD_LIMIT / 2 + 8);
  const photo = await t.run((ctx) => storeTestImage(ctx));
  await t.mutation(internal.avatars.register, {
    owner: userId,
    storageId: photo,
  });
  expect(await usage()).toBe(GUEST_UPLOAD_LIMIT / 2 + 8 + 5);
  await create();
  expect(await usage()).toBe(GUEST_UPLOAD_LIMIT);
  await expect(
    t.mutation(internal.avatars.register, { owner: userId, storageId: photo }),
  ).rejects.toThrow(/limit reached/);
});

it("reconciles social counters and preserves unrelated activity during guest discard", async () => {
  const t = setup(),
    userId = await signIn(t),
    createdAt = Date.now();
  const authorId = "writer";
  const records = await t.run(async (ctx) => {
    const writer = await ctx.db.insert("users", {
      userId: authorId,
      displayName: "Writer",
      publishedPostCount: 1,
      followingCount: 2,
      followerCount: 2,
      unreadNotificationCount: 2,
      createdAt,
    });
    const postId = await ctx.db.insert("posts", {
      authorId,
      title: "Keep",
      body: "Article",
      tags: [],
      status: "published",
      publishedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
      likeCount: 2,
      commentCount: 1,
    });
    const commentId = await ctx.db.insert("comments", {
      postId,
      authorId,
      authorName: "Writer",
      body: "Keep",
      createdAt,
      orderKey: "a",
      likeCount: 2,
    });
    await ctx.db.insert("authorAnalytics", {
      authorId,
      likesReceived: 2,
      uniqueViews: 0,
    });
    for (const actorId of [userId, "reader"]) {
      await ctx.db.insert("likes", { userId: actorId, postId, createdAt });
      await ctx.db.insert("commentLikes", {
        userId: actorId,
        commentId,
        createdAt,
      });
      await ctx.db.insert("follows", {
        followerId: actorId,
        followingId: authorId,
        createdAt,
      });
      await ctx.db.insert("follows", {
        followerId: authorId,
        followingId: actorId,
        createdAt,
      });
      await ctx.db.insert("notifications", {
        actorId,
        recipientId: authorId,
        type: "post_like",
        postId,
        dedupeKey: "like",
        createdAt,
      });
    }
    await ctx.db.insert("notifications", {
      actorId: authorId,
      recipientId: userId,
      type: "follow",
      dedupeKey: "follow",
      createdAt,
    });
    return { writer, postId, commentId };
  });
  await t.mutation(internal.guests.discardGuest, { userId });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.run(async (ctx) => {
    expect(await ctx.db.get(records.writer)).toMatchObject({
      followingCount: 1,
      followerCount: 1,
      unreadNotificationCount: 1,
    });
    expect((await ctx.db.get(records.postId))?.likeCount).toBe(1);
    expect((await ctx.db.get(records.commentId))?.likeCount).toBe(1);
    expect(
      (await ctx.db.query("authorAnalytics").unique())?.likesReceived,
    ).toBe(1);
    expect((await ctx.db.query("notifications").unique())?.actorId).toBe(
      "reader",
    );
    expect((await ctx.db.query("likes").unique())?.userId).toBe("reader");
    expect((await ctx.db.query("commentLikes").unique())?.userId).toBe(
      "reader",
    );
    expect(await ctx.db.query("follows").collect()).toHaveLength(2);
  });
});
