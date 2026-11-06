/**
 * Unit tests for Convex post queries and mutations.
 * Covers the structured-only publish body contract, inline upload claims,
 * auth rejection, pagination, image URL resolution, comment counting, and the
 * authenticated-owner test harness limitation because `safeGetAuthUser` uses
 * the Better Auth component (see convex/bookmarks.test.ts:1-12).
 */

/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { register } from "@convex-dev/better-auth/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, components } from "./_generated/api";
import schema from "./schema";
import { isValidPostTags } from "../lib/constants/post-tags";
import {
  BLOCKNOTE_FORMAT,
  extractImageStorageIds,
  MIN_POST_TEXT_LENGTH,
  MAX_POST_TEXT_LENGTH,
} from "../lib/post-content";
import {
  isValidDraftPostBody,
  isValidPublishPostBody,
  validateInlineUploadClaims,
} from "./posts";
import {
  getPublishedPost,
  requirePublishedPost,
  validatePublishedEditUploadClaims,
} from "./postLifecycle";

afterEach(() => vi.useRealTimers());
import type { Id } from "./_generated/dataModel";
import { storeTestImage } from "./testUtils/storage";

const modules = import.meta.glob("./**/*.ts");

async function createPostTestUser(
  t: ReturnType<typeof convexTest>,
  email: string,
) {
  register(t);
  registerRateLimiter(t);
  const identity = await t.run(async (ctx) => {
    const now = Date.now();
    const user = await ctx.runMutation(components.betterAuth.adapter.create, {
      input: {
        model: "user",
        data: {
          name: "Lifecycle owner",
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
            token: `lifecycle-${email}`,
            expiresAt: now + 60_000,
            createdAt: now,
            updatedAt: now,
          },
        },
      },
    );
    return { subject: user._id, sessionId: session._id };
  });
  await t.withIdentity(identity).mutation(api.users.syncUser, {});
  return identity;
}

function lifecycleBody(text = "A publishable lifecycle body.") {
  return JSON.stringify({
    format: BLOCKNOTE_FORMAT,
    blocks: [
      {
        type: "paragraph",
        content: [{ type: "text", text }],
      },
    ],
  });
}

async function createClaimedCover(
  t: ReturnType<typeof convexTest>,
  userId: string,
  options: { blob?: Blob; postId?: Id<"posts">; expiresAt?: number } = {},
) {
  return await t.run(async (ctx) => {
    const storageId = await storeTestImage(ctx, options.blob);
    await ctx.db.insert("pendingUploads", {
      userId,
      storageId,
      postId: options.postId,
      createdAt: Date.now(),
      expiresAt: options.expiresAt ?? Date.now() + 60_000,
    });
    return storageId;
  });
}

describe("publication cover integrity", () => {
  it.each(["foreign", "expired", "unclaimed"] as const)(
    "rejects a usable but %s cover claim",
    async (kind) => {
      vi.useFakeTimers();
      const t = convexTest(schema, modules);
      const identity = await createPostTestUser(
        t,
        `cover-claim-${kind}@example.com`,
      );
      const imageStorageId =
        kind === "unclaimed"
          ? await t.run((ctx) => storeTestImage(ctx))
          : await createClaimedCover(
              t,
              kind === "foreign" ? "another-author" : identity.subject,
              { expiresAt: kind === "expired" ? Date.now() - 1 : undefined },
            );
      const proposal = {
        title: "Unauthorized cover",
        body: lifecycleBody(),
        tags: [],
        imageStorageId,
      };
      const owner = t.withIdentity(identity);
      const attempt = await owner.mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "claim-cover",
        operationKind: "publish",
        proposal,
      });
      expect(
        await owner.mutation(api.posts.publishPost, {
          attemptId: attempt.attemptId,
          proposal,
        }),
      ).toMatchObject({ kind: "failed", category: "invalid-media" });
      expect(await t.run((ctx) => ctx.db.query("posts").take(1))).toEqual([]);
      const claim = await t.run((ctx) =>
        ctx.db
          .query("pendingUploads")
          .withIndex("by_storageId", (q) => q.eq("storageId", imageStorageId))
          .unique(),
      );
      expect(claim?.consumedAt).toBeUndefined();
    },
  );

  it.each([
    ["empty", () => new Blob([], { type: "image/png" })],
    ["non-image", () => new Blob(["audio"], { type: "audio/mpeg" })],
    [
      "oversize",
      () =>
        new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }),
    ],
    ["deleted", () => new Blob(["gone"], { type: "image/png" })],
  ] as const)(
    "rejects a %s replacement cover without changing the published source",
    async (kind, blob) => {
      vi.useFakeTimers();
      const t = convexTest(schema, modules);
      const identity = await createPostTestUser(
        t,
        `replacement-cover-${kind}@example.com`,
      );
      const owner = t.withIdentity(identity);
      const initialProposal = {
        title: "Retained source",
        body: lifecycleBody(),
        tags: ["Technology"],
        imageStorageId: await createClaimedCover(t, identity.subject),
      };
      const initialAttempt = await owner.mutation(
        api.writeAttempts.reserveAttempt,
        {
          clientRequestId: "initial",
          operationKind: "publish",
          proposal: initialProposal,
        },
      );
      const published = await owner.mutation(api.posts.publishPost, {
        attemptId: initialAttempt.attemptId,
        proposal: initialProposal,
      });
      if (published.kind !== "succeeded")
        throw new Error("Source fixture did not publish");
      const imageStorageId = await createClaimedCover(t, identity.subject, {
        blob: blob(),
        postId: published.postId,
      });
      if (kind === "deleted")
        await t.run((ctx) => ctx.storage.delete(imageStorageId));
      const readState = () =>
        t.run(async (ctx) => ({
          post: await ctx.db.get(published.postId),
          summary: await ctx.db
            .query("discoverPosts")
            .withIndex("by_postId", (q) => q.eq("postId", published.postId))
            .unique(),
          search: await ctx.db
            .query("discoverPostSearch")
            .withIndex("by_postId", (q) => q.eq("postId", published.postId))
            .unique(),
          topics: await ctx.db.query("discoverPostTopics").take(10),
          topicStats: await ctx.db.query("topicStats").take(10),
          claims: await ctx.db.query("pendingUploads").take(10),
          stats: await ctx.db.query("stats").take(1),
          user: await ctx.db.query("users").take(1),
        }));
      const before = await readState();
      const proposal = {
        ...initialProposal,
        title: "Invalid replacement",
        tags: ["Design"],
        imageStorageId,
      };
      const attempt = await owner.mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "replace",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal,
      });
      expect(
        await owner.mutation(api.posts.updatePublishedPost, {
          attemptId: attempt.attemptId,
          proposal,
        }),
      ).toMatchObject({ kind: "failed", category: "invalid-media" });
      expect(await readState()).toEqual(before);
    },
  );

  it("keeps coverless drafts and pending edits saveable but refuses their publication", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(
      t,
      "coverless-drafts@example.com",
    );
    const owner = t.withIdentity(identity);
    const proposal = {
      title: "Coverless draft",
      body: lifecycleBody(),
      tags: [],
    };
    const draftAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "draft",
        operationKind: "save-draft",
        proposal,
      },
    );
    const draft = await owner.mutation(api.posts.saveDraft, {
      attemptId: draftAttempt.attemptId,
      proposal,
    });
    expect(draft.kind).toBe("succeeded");
    if (draft.kind !== "succeeded") throw new Error("Draft did not save");
    const publishAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "draft-publish",
        operationKind: "publish",
        postId: draft.postId,
        expectedUpdatedAt: draft.updatedAt,
        proposal,
      },
    );
    expect(
      await owner.mutation(api.posts.publishPost, {
        attemptId: publishAttempt.attemptId,
        proposal,
      }),
    ).toMatchObject({ kind: "failed", category: "invalid-proposal" });
    expect(await t.run((ctx) => ctx.db.get(draft.postId))).toMatchObject({
      status: "draft",
    });

    const coveredProposal = {
      ...proposal,
      imageStorageId: await createClaimedCover(t, identity.subject, {
        postId: draft.postId,
      }),
    };
    const coveredAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "covered-publish",
        operationKind: "publish",
        postId: draft.postId,
        expectedUpdatedAt: draft.updatedAt,
        proposal: coveredProposal,
      },
    );
    const published = await owner.mutation(api.posts.publishPost, {
      attemptId: coveredAttempt.attemptId,
      proposal: coveredProposal,
    });
    if (published.kind !== "succeeded")
      throw new Error("Covered draft did not publish");
    const before = await t.run((ctx) => ctx.db.get(published.postId));
    const pendingAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "pending",
        operationKind: "save-draft",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal,
      },
    );
    const pending = await owner.mutation(api.posts.saveDraft, {
      attemptId: pendingAttempt.attemptId,
      proposal,
    });
    expect(pending.kind).toBe("succeeded");
    if (pending.kind !== "succeeded")
      throw new Error("Pending edit did not save");
    const updateAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "pending-publish",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: pending.updatedAt,
        proposal,
      },
    );
    expect(
      await owner.mutation(api.posts.updatePublishedPost, {
        attemptId: updateAttempt.attemptId,
        proposal,
      }),
    ).toMatchObject({ kind: "failed", category: "invalid-proposal" });
    expect(await t.run((ctx) => ctx.db.get(published.postId))).toEqual(before);
    expect(
      (
        await owner.query(api.posts.getDrafts, {
          paginationOpts: { cursor: null, numItems: 12 },
        })
      ).page,
    ).toHaveLength(1);
  });

  it("publishes a draft's retained cover then replaces it once with an owned image", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "retained-cover@example.com");
    const owner = t.withIdentity(identity);
    const imageStorageId = await createClaimedCover(t, identity.subject);
    const proposal = {
      title: "Covered draft",
      body: lifecycleBody(),
      tags: [],
      imageStorageId,
    };
    const saveAttempt = await owner.mutation(api.writeAttempts.reserveAttempt, {
      clientRequestId: "save",
      operationKind: "save-draft",
      proposal,
    });
    const draft = await owner.mutation(api.posts.saveDraft, {
      attemptId: saveAttempt.attemptId,
      proposal,
    });
    if (draft.kind !== "succeeded") throw new Error("Draft did not save");
    const publishAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "publish",
        operationKind: "publish",
        postId: draft.postId,
        expectedUpdatedAt: draft.updatedAt,
        proposal,
      },
    );
    const published = await owner.mutation(api.posts.publishPost, {
      attemptId: publishAttempt.attemptId,
      proposal,
    });
    expect(published).toMatchObject({
      kind: "succeeded",
      postId: draft.postId,
    });
    if (published.kind !== "succeeded")
      throw new Error("Draft did not publish");
    const replacement = await createClaimedCover(t, identity.subject, {
      postId: published.postId,
    });
    const replacementProposal = { ...proposal, imageStorageId: replacement };
    const updateAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "update",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal: replacementProposal,
      },
    );
    const updated = await owner.mutation(api.posts.updatePublishedPost, {
      attemptId: updateAttempt.attemptId,
      proposal: replacementProposal,
    });
    expect(updated.kind).toBe("succeeded");
    expect(
      await owner.mutation(api.posts.updatePublishedPost, {
        attemptId: updateAttempt.attemptId,
        proposal: replacementProposal,
      }),
    ).toEqual(updated);
    expect(await t.run((ctx) => ctx.db.get(published.postId))).toMatchObject({
      imageStorageId: replacement,
    });
    expect(
      (await owner.query(api.users.getCurrentUser, {}))?.publishedPostCount,
    ).toBe(1);
    const staleAttempt = await owner.mutation(
      api.writeAttempts.reserveAttempt,
      {
        clientRequestId: "stale",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal: replacementProposal,
      },
    );
    expect(
      await owner.mutation(api.posts.updatePublishedPost, {
        attemptId: staleAttempt.attemptId,
        proposal: replacementProposal,
      }),
    ).toMatchObject({ kind: "failed", category: "conflict" });
  });

  it.each(["publish", "update-post"] as const)(
    "rejects a missing cover on %s without changing source, projections or counts",
    async (operationKind) => {
      vi.useFakeTimers();
      const t = convexTest(schema, modules);
      const identity = await createPostTestUser(
        t,
        `no-cover-${operationKind}@example.com`,
      );
      const owner = t.withIdentity(identity);
      const imageStorageId = await createClaimedCover(t, identity.subject);
      const initialProposal = {
        title: "Covered source",
        body: lifecycleBody(),
        tags: ["Technology"],
        imageStorageId,
      };
      const initialAttempt = await owner.mutation(
        api.writeAttempts.reserveAttempt,
        {
          clientRequestId: "covered-source",
          operationKind: "publish",
          proposal: initialProposal,
        },
      );
      const published = await owner.mutation(api.posts.publishPost, {
        attemptId: initialAttempt.attemptId,
        proposal: initialProposal,
      });
      expect(published.kind).toBe("succeeded");
      if (published.kind !== "succeeded")
        throw new Error("Source fixture did not publish");
      const readState = () =>
        t.run(async (ctx) => ({
          posts: await ctx.db.query("posts").take(10),
          summaries: await ctx.db.query("discoverPosts").take(10),
          search: await ctx.db.query("discoverPostSearch").take(10),
          topics: await ctx.db.query("discoverPostTopics").take(10),
          topicStats: await ctx.db.query("topicStats").take(10),
          stats: await ctx.db.query("stats").take(1),
          users: await ctx.db.query("users").take(1),
          claims: await ctx.db.query("pendingUploads").take(10),
        }));
      const before = await readState();
      const proposal = {
        title: "Coverless change",
        body: lifecycleBody(),
        tags: ["Design"],
      };
      const attempt = await owner.mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "missing-cover",
        operationKind,
        proposal,
        ...(operationKind === "update-post" && {
          postId: published.postId,
          expectedUpdatedAt: published.updatedAt,
        }),
      });
      const endpoint =
        operationKind === "publish"
          ? api.posts.publishPost
          : api.posts.updatePublishedPost;
      const result = await owner.mutation(endpoint, {
        attemptId: attempt.attemptId,
        proposal,
      });
      expect(result).toMatchObject({
        kind: "failed",
        category: "invalid-proposal",
      });
      expect(await readState()).toEqual(before);
      expect(
        await owner.mutation(endpoint, {
          attemptId: attempt.attemptId,
          proposal,
        }),
      ).toEqual(result);
    },
  );

  it.each([
    ["empty", () => new Blob([], { type: "image/png" })],
    ["non-image", () => new Blob(["not an image"], { type: "audio/mpeg" })],
    [
      "oversize",
      () =>
        new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }),
    ],
    ["deleted", () => new Blob(["deleted"], { type: "image/png" })],
  ] as const)(
    "rejects a %s cover before consuming claims or publishing",
    async (kind, blob) => {
      vi.useFakeTimers();
      const t = convexTest(schema, modules);
      const identity = await createPostTestUser(
        t,
        `invalid-cover-${kind}@example.com`,
      );
      const owner = t.withIdentity(identity);
      const imageStorageId = await createClaimedCover(t, identity.subject, {
        blob: blob(),
      });
      if (kind === "deleted")
        await t.run((ctx) => ctx.storage.delete(imageStorageId));
      const proposal = {
        title: "Invalid cover",
        body: lifecycleBody(),
        tags: ["Technology"],
        imageStorageId,
      };
      const attempt = await owner.mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "invalid-cover",
        operationKind: "publish",
        proposal,
      });
      const result = await owner.mutation(api.posts.publishPost, {
        attemptId: attempt.attemptId,
        proposal,
      });
      expect(result).toMatchObject({
        kind: "failed",
        category: "invalid-media",
      });
      const state = await t.run(async (ctx) => ({
        posts: await ctx.db.query("posts").take(1),
        projections: await ctx.db.query("discoverPosts").take(1),
        stats: await ctx.db.query("stats").take(1),
        claim: await ctx.db
          .query("pendingUploads")
          .withIndex("by_storageId", (q) => q.eq("storageId", imageStorageId))
          .unique(),
      }));
      expect(state.posts).toEqual([]);
      expect(state.projections).toEqual([]);
      expect(state.stats).toEqual([]);
      expect(state.claim?.consumedAt).toBeUndefined();
    },
  );
});

describe("posts functions", () => {
  it("uses one generic published-post contract for published and draft rows", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const published = await ctx.db.insert("posts", {
        title: "Published",
        body: "Published body",
        authorId: "author-1",
        status: "published",
        publishedAt: 2,
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 2,
        updatedAt: 2,
      });
      const draft = await ctx.db.insert("posts", {
        title: "Draft",
        body: "Draft body",
        authorId: "author-1",
        status: "draft",
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 3,
        updatedAt: 3,
      });
      return { published, draft };
    });

    await t.run(async (ctx) => {
      await expect(getPublishedPost(ctx, ids.published)).resolves.toMatchObject(
        {
          _id: ids.published,
        },
      );
      await expect(getPublishedPost(ctx, ids.draft)).resolves.toBeNull();
      await expect(requirePublishedPost(ctx, ids.draft)).rejects.toThrow(
        "Post not found.",
      );
    });
  });

  it("hides draft rows from global, author, and detail reads", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => ({
      published: await ctx.db.insert("posts", {
        title: "Published",
        body: "Published body",
        authorId: "author-1",
        status: "published",
        publishedAt: 2,
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 2,
        updatedAt: 2,
      }),
      draft: await ctx.db.insert("posts", {
        title: "Draft",
        body: "Draft body",
        authorId: "author-1",
        status: "draft",
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 3,
        updatedAt: 3,
      }),
    }));

    const global = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(global.page.map((post) => post.title)).toEqual(["Published"]);

    const author = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "author-1",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(author.page.map((post) => post.title)).toEqual(["Published"]);
    expect(
      await t.query(api.posts.getPostById, { postId: ids.draft }),
    ).toBeNull();
    expect(
      (await t.query(api.posts.getPostById, { postId: ids.published }))?.title,
    ).toBe("Published");
  });

  it("returns isBookmarked false for anonymous callers across published post reads", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Saved by someone else",
        body: "Body.",
        authorId: "author-1",
        status: "published",
        publishedAt: 2,
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 2,
        updatedAt: 2,
      });
      await ctx.db.insert("bookmarks", {
        userId: "other-user",
        postId,
        createdAt: 3,
      });
      return postId;
    });

    // convex-test cannot register Better Auth's component fixture, so this
    // asserts the strongest available boundary: another user's bookmark is
    // never exposed to an anonymous caller. Authenticated ownership remains
    // server-derived through safeGetAuthUser in production.
    const global = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    const author = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "author-1",
      paginationOpts: { numItems: 10, cursor: null },
    });
    const detail = await t.query(api.posts.getPostById, { postId });

    expect(global.page[0].isBookmarked).toBe(false);
    expect(author.page[0].isBookmarked).toBe(false);
    expect(detail?.isBookmarked).toBe(false);
  });

  const storageId = "storage-image-1" as Id<"_storage">;
  const secondStorageId = "storage-image-2" as Id<"_storage">;
  const sessionId = "session-1" as Id<"pendingUploads">;

  const claim = (
    overrides: Partial<{
      _id: Id<"pendingUploads">;
      userId: string;
      storageId: Id<"_storage">;
      expiresAt: number;
      consumedAt: number;
    }> = {},
  ) => ({
    _id: sessionId,
    userId: "author-1",
    storageId,
    createdAt: 1,
    expiresAt: 100,
    ...overrides,
  });

  it("accepts unique owned unexpired inline upload claims", () => {
    expect(
      validateInlineUploadClaims(
        [storageId, secondStorageId],
        [
          claim(),
          claim({
            _id: "session-2" as Id<"pendingUploads">,
            storageId: secondStorageId,
          }),
        ],
        "author-1",
        50,
      ),
    ).toEqual([sessionId, "session-2"]);
  });

  it("allows duplicate local media references to use one claim", () => {
    const imageStorageIds = extractImageStorageIds([
      {
        type: "image",
        props: {
          source: { kind: "storage", id: storageId },
          name: "First image",
        },
      },
      {
        type: "audio",
        props: {
          source: { kind: "storage", id: storageId },
          name: "Repeated audio",
        },
      },
      {
        type: "video",
        props: {
          source: { kind: "storage", id: secondStorageId },
          name: "demo.mp4",
        },
      },
    ]);

    expect(imageStorageIds).toEqual([storageId, secondStorageId]);
    expect(
      validateInlineUploadClaims(
        imageStorageIds as Id<"_storage">[],
        [
          claim(),
          claim({
            _id: "session-2" as Id<"pendingUploads">,
            storageId: secondStorageId,
          }),
        ],
        "author-1",
        50,
      ),
    ).toEqual([sessionId, "session-2"]);
  });

  it.each([
    ["missing", null],
    ["foreign", claim({ userId: "author-2" })],
    ["malformed", claim({ storageId: secondStorageId })],
  ])("rejects %s inline upload claims before insertion", (_reason, value) => {
    expect(() =>
      validateInlineUploadClaims([storageId], [value], "author-1", 50),
    ).toThrow("Invalid inline upload claim");
  });

  it("reports an expired matching claim distinctly", () => {
    expect(() =>
      validateInlineUploadClaims(
        [storageId],
        [claim({ expiresAt: 50 })],
        "author-1",
        50,
      ),
    ).toThrow("Inline image expired");
  });

  it("rejects a claim that was already consumed by a published post", () => {
    expect(() =>
      validateInlineUploadClaims(
        [storageId],
        [claim({ consumedAt: 75 })],
        "author-1",
        50,
      ),
    ).toThrow("Invalid inline upload claim");
  });

  it("accepts valid structured publish bodies", () => {
    const structuredBody = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Valid post content." }],
        },
      ],
    });

    expect(isValidPublishPostBody(structuredBody)).toBe(true);
  });

  it("rejects non-canonical bodies for new posts", () => {
    expect(isValidPublishPostBody("Plain text content.")).toBe(false);
    expect(isValidPublishPostBody("")).toBe(false);
    expect(isValidPublishPostBody("null")).toBe(false);
    expect(
      isValidPublishPostBody(JSON.stringify({ format: "other@1", blocks: [] })),
    ).toBe(false);
  });

  it("accepts a table-only body when the cells carry enough text", () => {
    const tableBody = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [
        {
          type: "table",
          props: { textColor: "default" },
          content: {
            type: "tableContent",
            columnWidths: [null],
            rows: [
              {
                cells: [
                  {
                    type: "tableCell",
                    content: [
                      { type: "text", text: "Table only content here." },
                    ],
                    props: {
                      colspan: 1,
                      rowspan: 1,
                      backgroundColor: "default",
                      textColor: "default",
                      textAlignment: "left",
                    },
                  },
                ],
              },
            ],
          },
        },
      ],
    });

    expect(isValidPublishPostBody(tableBody)).toBe(true);
  });

  it("accepts a body whose only readable text is an audio caption", () => {
    const audioBody = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [
        {
          type: "audio",
          props: {
            source: { kind: "url", url: "https://cdn.example.com/audio.mp3" },
            name: "audio.mp3",
            caption: "Audio caption text long enough.",
            backgroundColor: "default",
            showPreview: true,
          },
        },
      ],
    });

    expect(isValidPublishPostBody(audioBody)).toBe(true);
  });

  it("accepts structured bodies at the exact readable-text boundaries", () => {
    const bodyWithText = (text: string) =>
      JSON.stringify({
        format: BLOCKNOTE_FORMAT,
        blocks: [
          {
            type: "paragraph",
            content: [{ type: "text", text }],
          },
        ],
      });

    expect(
      isValidPublishPostBody(bodyWithText("x".repeat(MIN_POST_TEXT_LENGTH))),
    ).toBe(true);
    expect(
      isValidPublishPostBody(
        bodyWithText("x".repeat(MIN_POST_TEXT_LENGTH - 1)),
      ),
    ).toBe(false);
    expect(
      isValidPublishPostBody(bodyWithText("x".repeat(MAX_POST_TEXT_LENGTH))),
    ).toBe(true);
    expect(isValidPublishPostBody(bodyWithText(" ".repeat(10)))).toBe(false);
  });

  it("rejects malformed structured create-post bodies", () => {
    expect(
      isValidPublishPostBody(
        JSON.stringify({
          format: BLOCKNOTE_FORMAT,
          blocks: [{ type: "image", props: {} }],
        }),
      ),
    ).toBe(false);
    expect(
      isValidPublishPostBody(
        JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
      ),
    ).toBe(false);
  });

  it("rejects structured create-post bodies over the text limit", () => {
    expect(
      isValidPublishPostBody(
        JSON.stringify({
          format: BLOCKNOTE_FORMAT,
          blocks: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "x".repeat(MAX_POST_TEXT_LENGTH + 1),
                },
              ],
            },
          ],
        }),
      ),
    ).toBe(false);
  });

  it("keeps draft validation permissive and publish validation strict", () => {
    const emptyBody = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [],
    });
    const shortBody = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "short" }],
        },
      ],
    });

    expect(isValidDraftPostBody(emptyBody)).toBe(true);
    expect(isValidDraftPostBody(shortBody)).toBe(true);
    expect(isValidPublishPostBody(emptyBody)).toBe(false);
    expect(isValidPublishPostBody(shortBody)).toBe(false);
  });

  it("rejects draft and publish mutations when unauthenticated", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Draft",
        body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
        authorId: "author-1",
        status: "draft",
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    const attemptId = await t.run(async (ctx) =>
      ctx.db.insert("writeAttempts", {
        userId: "author-1",
        clientRequestId: "unauthenticated-request",
        operationKind: "save-draft",
        fingerprint: "fingerprint",
        expiresAt: Date.now() + 60_000,
      }),
    );

    await expect(
      t.mutation(api.posts.saveDraft, {
        attemptId,
        proposal: {
          title: "",
          body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
          tags: [],
        },
      }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      t.mutation(api.posts.publishPost, {
        attemptId,
        proposal: {
          title: "Published",
          body: JSON.stringify({
            format: BLOCKNOTE_FORMAT,
            blocks: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Published content." }],
              },
            ],
          }),
          tags: [],
        },
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("cleans removed draft uploads through a bounded job after saving", async () => {
    const t = convexTest(schema, modules);
    register(t);
    vi.useFakeTimers();
    const identity = await t.run(async (ctx) => {
      const now = Date.now();
      const user = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Draft owner",
            email: "draft-save@example.com",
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
              token: "draft-save-session",
              expiresAt: now + 60_000,
              createdAt: now,
              updatedAt: now,
            },
          },
        },
      );
      return { subject: user._id, sessionId: session._id };
    });
    await t.withIdentity(identity).mutation(api.users.syncUser, {});
    const ids = await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(new Blob(["removed"]));
      const postId = await ctx.db.insert("posts", {
        title: "Draft",
        body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
        tags: [],
        authorId: identity.subject,
        imageStorageId: storageId,
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const claimId = await ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        postId,
        storageId,
        createdAt: 1,
        expiresAt: Number.MAX_SAFE_INTEGER,
      });
      return { postId, claimId, storageId };
    });

    const proposal = {
      title: "Draft",
      body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
      tags: [],
    };
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "cleanup-save-1",
        operationKind: "save-draft",
        postId: ids.postId,
        expectedUpdatedAt: 1,
        proposal,
      });
    await t.withIdentity(identity).mutation(api.posts.saveDraft, {
      attemptId: attempt.attemptId,
      proposal,
    });
    await expect(
      t.run(async (ctx) => ctx.db.get(ids.claimId)),
    ).resolves.not.toBeNull();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await expect(
      t.run(async (ctx) => ctx.db.get(ids.claimId)),
    ).resolves.toBeNull();
    await expect(
      t.run(async (ctx) => ctx.storage.getUrl(ids.storageId)),
    ).resolves.toBeNull();
  });

  it("cleans removed draft uploads when publishing the draft", async () => {
    const t = convexTest(schema, modules);
    register(t);
    vi.useFakeTimers();
    const identity = await t.run(async (ctx) => {
      const now = Date.now();
      const user = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Publish owner",
            email: "publish-cleanup@example.com",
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
              token: "publish-cleanup-session",
              expiresAt: now + 60_000,
              createdAt: now,
              updatedAt: now,
            },
          },
        },
      );
      return { subject: user._id, sessionId: session._id };
    });
    await t.withIdentity(identity).mutation(api.users.syncUser, {});
    const ids = await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(new Blob(["removed"]));
      const postId = await ctx.db.insert("posts", {
        title: "Draft",
        body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
        tags: [],
        authorId: identity.subject,
        imageStorageId: storageId,
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const claimId = await ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        postId,
        storageId,
        createdAt: 1,
        expiresAt: Number.MAX_SAFE_INTEGER,
      });
      return { postId, claimId, storageId };
    });
    const proposal = {
      title: "Published draft",
      imageStorageId: await createClaimedCover(t, identity.subject, {
        postId: ids.postId,
      }),
      body: JSON.stringify({
        format: BLOCKNOTE_FORMAT,
        blocks: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "This published draft has enough readable content.",
              },
            ],
          },
        ],
      }),
      tags: [],
    };
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "cleanup-publish-1",
        operationKind: "publish",
        postId: ids.postId,
        expectedUpdatedAt: 1,
        proposal,
      });
    await t.withIdentity(identity).mutation(api.posts.publishPost, {
      attemptId: attempt.attemptId,
      proposal,
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await expect(
      t.run(async (ctx) => ctx.db.get(ids.claimId)),
    ).resolves.toBeNull();
    await expect(
      t.run(async (ctx) => ctx.storage.getUrl(ids.storageId)),
    ).resolves.toBeNull();
  });

  it("preserves a retained draft upload claim during cleanup", async () => {
    const t = convexTest(schema, modules);
    register(t);
    vi.useFakeTimers();
    const identity = await t.run(async (ctx) => {
      const now = Date.now();
      const user = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Retained draft owner",
            email: "retained-draft@example.com",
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
              token: "retained-draft-session",
              expiresAt: now + 60_000,
              createdAt: now,
              updatedAt: now,
            },
          },
        },
      );
      return { subject: user._id, sessionId: session._id };
    });
    await t.withIdentity(identity).mutation(api.users.syncUser, {});
    const ids = await t.run(async (ctx) => {
      const retainedStorageId = await ctx.storage.store(new Blob(["retained"]));
      const removedStorageId = await ctx.storage.store(new Blob(["removed"]));
      const postId = await ctx.db.insert("posts", {
        title: "Draft",
        body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
        tags: [],
        authorId: identity.subject,
        imageStorageId: retainedStorageId,
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const retainedClaimId = await ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        postId,
        storageId: retainedStorageId,
        createdAt: 1,
        expiresAt: Number.MAX_SAFE_INTEGER,
      });
      const removedClaimId = await ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        postId,
        storageId: removedStorageId,
        createdAt: 1,
        expiresAt: Number.MAX_SAFE_INTEGER,
      });
      return {
        postId,
        retainedClaimId,
        retainedStorageId,
        removedClaimId,
        removedStorageId,
      };
    });

    const proposal = {
      title: "Draft",
      body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
      tags: [],
      imageStorageId: ids.retainedStorageId,
    };
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "retained-save-1",
        operationKind: "save-draft",
        postId: ids.postId,
        expectedUpdatedAt: 1,
        proposal,
      });
    await t.withIdentity(identity).mutation(api.posts.saveDraft, {
      attemptId: attempt.attemptId,
      proposal,
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    await expect(
      t.run(async (ctx) => ctx.db.get(ids.retainedClaimId)),
    ).resolves.not.toBeNull();
    await expect(
      t.run(async (ctx) => ctx.db.get(ids.removedClaimId)),
    ).resolves.toBeNull();
    await expect(
      t.run(async (ctx) => ctx.storage.getUrl(ids.retainedStorageId)),
    ).resolves.not.toBeNull();
    await expect(
      t.run(async (ctx) => ctx.storage.getUrl(ids.removedStorageId)),
    ).resolves.toBeNull();
  });

  it("increments the author's published count exactly once on publish", async () => {
    const t = convexTest(schema, modules);
    register(t);
    vi.useFakeTimers();
    vi.setSystemTime(100);
    const followerId = "publish-follower";
    const identity = await t.run(async (ctx) => {
      const now = Date.now();
      const user = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Publisher",
            email: "publisher@example.com",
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
              token: "publish-session",
              expiresAt: now + 60_000,
              createdAt: now,
              updatedAt: now,
            },
          },
        },
      );
      return { subject: user._id, sessionId: session._id };
    });
    await t.withIdentity(identity).mutation(api.users.syncUser, {});
    await t.run(async (ctx) => {
      for (const createdAt of [1, 2]) {
        await ctx.db.insert("posts", {
          title: "Existing post",
          body: "Body",
          tags: [],
          authorId: identity.subject,
          status: "published",
          publishedAt: createdAt,
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt,
          updatedAt: createdAt,
        });
      }
      await ctx.db.insert("users", {
        userId: followerId,
        displayName: "Follower",
        followerCount: 0,
        followingCount: 1,
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      await ctx.db.insert("follows", {
        followerId,
        followingId: identity.subject,
        createdAt: Date.now(),
      });
    });
    const postId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Publish me",
        body: JSON.stringify({
          format: BLOCKNOTE_FORMAT,
          blocks: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Publishable content." }],
            },
          ],
        }),
        tags: [],
        authorId: identity.subject,
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1_000,
      }),
    );
    const proposal = {
      title: "Publish me",
      imageStorageId: await createClaimedCover(t, identity.subject, { postId }),
      body: JSON.stringify({
        format: BLOCKNOTE_FORMAT,
        blocks: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Publishable content." }],
          },
        ],
      }),
      tags: [],
    };
    const before = await t.run(async (ctx) => {
      const follower = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", followerId))
        .unique();
      return follower?.unreadNotificationCount;
    });
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "publish-existing-1",
        operationKind: "publish",
        postId,
        expectedUpdatedAt: 1_000,
        proposal,
      });
    await t.withIdentity(identity).mutation(api.posts.publishPost, {
      attemptId: attempt.attemptId,
      proposal,
    });

    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const notifications = await t.run(
      async (ctx) => await ctx.db.query("notifications").collect(),
    );
    expect(notifications).toHaveLength(0);

    const after = await t.run(async (ctx) => {
      const follower = await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", followerId))
        .unique();
      return follower?.unreadNotificationCount;
    });
    expect(after).toBe(before);

    const feedRows = await t.run(
      async (ctx) => await ctx.db.query("feed").collect(),
    );
    expect(feedRows.length).toBeGreaterThan(0);

    await expect(
      t.run(async (ctx) =>
        ctx.db
          .query("users")
          .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
          .unique(),
      ),
    ).resolves.toMatchObject({ publishedPostCount: 1 });
    const published = await t.run(async (ctx) =>
      ctx.db
        .query("posts")
        .filter((q) => q.eq(q.field("title"), "Publish me"))
        .unique(),
    );
    expect(published).not.toBeNull();
    expect(published!.publishedAt).toBe(1_001);
    expect(published!.updatedAt).toBe(1_001);
  });

  it("fails softly for unauthenticated draft reads", async () => {
    const t = convexTest(schema, modules);

    expect(
      await t.query(api.posts.getDrafts, {
        paginationOpts: { numItems: 12, cursor: null },
      }),
    ).toMatchObject({ page: [], isDone: true });

    const draftId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Private draft",
        body: JSON.stringify({ format: BLOCKNOTE_FORMAT, blocks: [] }),
        authorId: "author-1",
        status: "draft",
        tags: [],
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    );

    expect(await t.query(api.posts.getDraftById, { draftId })).toBeNull();
    await expect(
      t.mutation(api.posts.deleteDraft, { draftId }),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects published editing when unauthenticated", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Published post",
        body: "Body content.",
        authorId: "author-1",
        tags: [],
        status: "published",
        publishedAt: 100,
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 100,
        updatedAt: 100,
      }),
    );
    const attemptId = await t.run(async (ctx) =>
      ctx.db.insert("writeAttempts", {
        userId: "author-1",
        clientRequestId: "unauthenticated-update",
        operationKind: "update-post",
        postId,
        expectedUpdatedAt: 100,
        fingerprint: "fingerprint",
        expiresAt: Date.now() + 60_000,
      }),
    );

    expect(
      await t.query(api.posts.getPublishedPostForEditing, { postId }),
    ).toBeNull();
    await expect(
      t.mutation(api.posts.updatePublishedPost, {
        attemptId,
        proposal: {
          title: "Updated title",
          body: "Updated body content.",
          tags: [],
        },
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("fails softly for a malformed draft target instead of rejecting the id", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "malformed-draft@example.com");

    const result = await t
      .withIdentity(identity)
      .query(api.posts.getDraftById, {
        draftId: "hand-edited-corrupted-draft" as Id<"posts">,
      });

    expect(result).toBeNull();
  });

  it("fails softly for a malformed published edit target instead of rejecting the id", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "malformed-post@example.com");

    const result = await t
      .withIdentity(identity)
      .query(api.posts.getPublishedPostForEditing, {
        postId: "hand-edited-corrupted-post" as Id<"posts">,
      });

    expect(result).toBeNull();
  });

  describe("published edit upload claims", () => {
    it("accepts retained consumed IDs and returns only new claim IDs", async () => {
      const t = convexTest(schema, modules);
      const { claimId, existingStorageId, newStorageId } = await t.run(
        async (ctx) => {
          const existingStorageId = await ctx.storage.store(new Blob(["old"]));
          const newStorageId = await ctx.storage.store(new Blob(["new"]));
          await ctx.db.insert("pendingUploads", {
            userId: "author-1",
            storageId: existingStorageId,
            consumedAt: 75,
            createdAt: 1,
            expiresAt: 100,
          });
          const claimId = await ctx.db.insert("pendingUploads", {
            userId: "author-1",
            storageId: newStorageId,
            createdAt: 50,
            expiresAt: 100,
          });
          return { claimId, existingStorageId, newStorageId };
        },
      );

      const result = await t.run(async (ctx) =>
        validatePublishedEditUploadClaims(
          ctx,
          [existingStorageId],
          [existingStorageId, newStorageId],
          "author-1",
          75,
          "post-1" as Id<"posts">,
        ),
      );

      expect(result).toEqual([claimId]);
    });

    it.each([
      ["foreign", { userId: "author-2" }],
      ["expired", { expiresAt: 75 }],
      ["consumed", { consumedAt: 50 }],
    ])("rejects a new %s claim", async (_reason, overrides) => {
      const t = convexTest(schema, modules);
      const newStorageId = await t.run(async (ctx) => {
        const storageId = await ctx.storage.store(new Blob(["new"]));
        await ctx.db.insert("pendingUploads", {
          userId: "author-1",
          storageId,
          createdAt: 1,
          expiresAt: 100,
          ...overrides,
        });
        return storageId;
      });

      await expect(
        t.run(async (ctx) =>
          validatePublishedEditUploadClaims(
            ctx,
            [],
            [newStorageId],
            "author-1",
            75,
            "post-1" as Id<"posts">,
          ),
        ),
      ).rejects.toThrow();
    });

    it("rejects a new claim attached to another post", async () => {
      const t = convexTest(schema, modules);
      const { newStorageId, targetPostId } = await t.run(async (ctx) => {
        const storageId = await ctx.storage.store(new Blob(["new"]));
        const otherPostId = await ctx.db.insert("posts", {
          title: "Other",
          body: "Body",
          authorId: "author-1",
          tags: [],
          status: "published",
          publishedAt: 1,
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: 1,
          updatedAt: 1,
        });
        await ctx.db.insert("pendingUploads", {
          userId: "author-1",
          storageId,
          postId: otherPostId,
          createdAt: 1,
          expiresAt: 100,
        });
        const targetPostId = await ctx.db.insert("posts", {
          title: "Target",
          body: "Body",
          authorId: "author-1",
          tags: [],
          status: "published",
          publishedAt: 2,
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: 2,
          updatedAt: 2,
        });
        return { newStorageId: storageId, targetPostId };
      });

      await expect(
        t.run(async (ctx) =>
          validatePublishedEditUploadClaims(
            ctx,
            [],
            [newStorageId],
            "author-1",
            75,
            targetPostId,
          ),
        ),
      ).rejects.toThrow();
    });

    it("rejects ambiguous new claims", async () => {
      const t = convexTest(schema, modules);
      const newStorageId = await t.run(async (ctx) => {
        const storageId = await ctx.storage.store(new Blob(["new"]));
        for (const createdAt of [1, 2]) {
          await ctx.db.insert("pendingUploads", {
            userId: "author-1",
            storageId,
            createdAt,
            expiresAt: 100,
          });
        }
        return storageId;
      });

      await expect(
        t.run(async (ctx) =>
          validatePublishedEditUploadClaims(
            ctx,
            [],
            [newStorageId],
            "author-1",
            75,
            "post-1" as Id<"posts">,
          ),
        ),
      ).rejects.toThrow("Invalid inline upload claim");
    });
  });

  it("returns posts in descending creation order", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      const firstImage = await ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "image/png" }),
      );

      await ctx.db.insert("posts", {
        title: "Older",
        body: "Older body content.",
        authorId: "user-1",
        tags: [],
        status: "published",
        imageStorageId: firstImage,
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });

      const secondImage = await ctx.storage.store(
        new Blob([new Uint8Array([2])], { type: "image/png" }),
      );

      await ctx.db.insert("posts", {
        title: "Newer",
        body: "Newer body content.",
        authorId: "user-1",
        tags: [],
        status: "published",
        imageStorageId: secondImage,
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(result.page.map((post) => post.title)).toEqual(["Newer", "Older"]);
  });

  it("validates canonical post tags independently on the server", () => {
    expect(isValidPostTags([])).toBe(true);
    expect(isValidPostTags(["Technology"])).toBe(true);
    expect(
      isValidPostTags(["Technology", "Design", "Music", "Theory", "Landscape"]),
    ).toBe(true);
    expect(isValidPostTags(["Unknown"])).toBe(false);
    expect(isValidPostTags(["Technology", "Technology"])).toBe(false);
    expect(
      isValidPostTags([
        "Technology",
        "Design",
        "Music",
        "Theory",
        "Landscape",
        "Science",
      ]),
    ).toBe(false);
  });

  it("filters exact tag membership while preserving source pagination cursors", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "Newest untagged",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 300,
        updatedAt: 300,
      });
      await ctx.db.insert("posts", {
        title: "Tagged technology",
        body: "Body.",
        authorId: "user-1",
        tags: ["Technology", "Design"],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 200,
        updatedAt: 200,
      });
      await ctx.db.insert("posts", {
        title: "Old untagged",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 100,
        updatedAt: 100,
      });
    });

    const firstPage = await t.query(api.posts.getPosts, {
      tag: "Technology",
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(firstPage.page).toEqual([]);
    expect(firstPage.isDone).toBe(false);

    const secondPage = await t.query(api.posts.getPosts, {
      tag: "Technology",
      paginationOpts: { numItems: 1, cursor: firstPage.continueCursor },
    });
    expect(secondPage.page.map((post) => post.title)).toEqual([
      "Tagged technology",
    ]);
  });

  it("returns an empty completed page for an unknown tag", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "Visible post",
        body: "Body.",
        authorId: "user-1",
        tags: ["RemovedTag"],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 100,
        updatedAt: 100,
      });
    });

    const unfiltered = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(unfiltered.page[0].tags).toEqual(["RemovedTag"]);

    const result = await t.query(api.posts.getPosts, {
      tag: "RemovedTag",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("returns null when post does not exist", async () => {
    const t = convexTest(schema, modules);

    const deletedId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "To be deleted",
        body: "Body content.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.delete(id);
      return id;
    });

    const result = await t.query(api.posts.getPostById, {
      postId: deletedId,
    });

    expect(result).toBeNull();
  });

  it("returns post with resolved imageUrl when post has an image", async () => {
    const t = convexTest(schema, modules);

    const insertedId = await t.run(async (ctx) => {
      const imageStorageId = await ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "image/png" }),
      );

      return await ctx.db.insert("posts", {
        title: "Post with image",
        body: "Body content.",
        authorId: "user-1",
        tags: [],
        status: "published",
        imageStorageId,
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, {
      postId: insertedId,
    });

    expect(result).not.toBeNull();
    expect(result?.title).toBe("Post with image");
    expect(result?.imageUrl).toBeTruthy();
    expect(typeof result?.imageUrl).toBe("string");
  });

  it("returns post with null imageUrl when post has no image", async () => {
    const t = convexTest(schema, modules);

    const insertedId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Post without image",
        body: "Body content.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, {
      postId: insertedId,
    });

    expect(result).not.toBeNull();
    expect(result?.title).toBe("Post without image");
    expect(result?.imageUrl).toBeNull();
    expect(result?.inlineImages).toEqual([]);
  });

  it("hydrates unique inline image URLs in document order", async () => {
    const t = convexTest(schema, modules);
    const { postId, first, second } = await t.run(async (ctx) => {
      const first = await ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "image/png" }),
      );
      const second = await ctx.storage.store(
        new Blob([new Uint8Array([2])], { type: "image/png" }),
      );

      return {
        postId: await ctx.db.insert("posts", {
          title: "Inline images",
          body: JSON.stringify({
            format: "blocknote@1",
            blocks: [
              {
                type: "image",
                props: { url: first, name: "First" },
              },
              {
                type: "bulletListItem",
                content: [{ type: "text", text: "Nested image" }],
                children: [
                  {
                    type: "image",
                    props: { url: second, name: "Second" },
                  },
                ],
              },
              {
                type: "image",
                props: { url: first, name: "Repeated" },
              },
            ],
          }),
          authorId: "user-1",
          tags: [],
          status: "published",
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }),
        first,
        second,
      };
    });

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.inlineImages).toHaveLength(2);
    expect(result?.inlineImages[0].storageId).toBe(first);
    expect(result?.inlineImages[0].url).toBeTruthy();
    expect(result?.inlineImages[1].storageId).toBe(second);
    expect(result?.inlineImages[1].url).toBeTruthy();
  });

  it("retains unresolved inline image entries as null URLs", async () => {
    const t = convexTest(schema, modules);
    const { postId, storageId } = await t.run(async (ctx) => {
      const storageId = await ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "image/png" }),
      );
      const postId = await ctx.db.insert("posts", {
        title: "Missing inline image",
        body: JSON.stringify({
          format: "blocknote@1",
          blocks: [
            {
              type: "image",
              props: { url: storageId, name: "Missing" },
            },
          ],
        }),
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.storage.delete(storageId);
      return { postId, storageId };
    });

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.inlineImages).toEqual([{ storageId, url: null }]);
  });

  it("returns the stored structured body verbatim from getPostById", async () => {
    const t = convexTest(schema, modules);
    const body = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Stored structured body" }],
        },
      ],
    });
    const postId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Structured post",
        body,
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 100,
        updatedAt: 100,
      }),
    );

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.body).toBe(body);
  });

  it("serves malformed stored structured bodies without inline images", async () => {
    const t = convexTest(schema, modules);
    const body = JSON.stringify({
      format: BLOCKNOTE_FORMAT,
      blocks: [{ type: "image", props: {} }],
    });
    const postId = await t.run(async (ctx) =>
      ctx.db.insert("posts", {
        title: "Malformed structured post",
        body,
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 100,
        updatedAt: 100,
      }),
    );

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.inlineImages).toEqual([]);
  });

  it("returns commentCount in getPosts", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("posts", {
        title: "Post with comments",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 2,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      return id;
    });

    const result = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });

    const found = result.page.find((p) => p._id === postId);
    expect(found).toBeDefined();
    expect(found?.commentCount).toBe(2);
  });

  it("hydrates author name and avatar in getPosts", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: "user-1",
        displayName: "Bob",
        avatarUrl: "https://example.com/bob.png",
        followerCount: 0,
        followingCount: 0,
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Bob's post",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page[0].authorName).toBe("Bob");
    expect(result.page[0].authorAvatarUrl).toBe("https://example.com/bob.png");
  });

  it("returns null authorAvatarUrl in getPosts when user has no users record", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "Ghost post",
        body: "Body.",
        authorId: "unknown-user",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPosts, {
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page[0].authorAvatarUrl).toBeNull();
  });

  it("returns total post count via countPosts", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "First",
        body: "Body one.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Second",
        body: "Body two.",
        authorId: "user-2",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Third",
        body: "Body three.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("stats", { totalPosts: 3 });
    });

    const count = await t.query(api.posts.countPosts, {});
    expect(count).toBe(3);
  });

  it("returns zero from countPosts when no posts exist", async () => {
    const t = convexTest(schema, modules);

    const count = await t.query(api.posts.countPosts, {});
    expect(count).toBe(0);
  });

  it("returns only the specified author's posts", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "First",
        body: "Body one.",
        authorId: "alice",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Second",
        body: "Body two.",
        authorId: "bob",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Third",
        body: "Body three.",
        authorId: "alice",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("stats", { totalPosts: 3 });
    });

    const posts = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "alice",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(posts.page.length).toBe(2);
    expect(posts.page[0].title).toBe("Third");
    expect(posts.page[1].title).toBe("First");
  });

  it("pagination works", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      for (let i = 0; i < 5; i++) {
        await ctx.db.insert("posts", {
          title: `Post ${i}`,
          body: "Body.",
          authorId: "alice",
          tags: [],
          status: "published",
          commentCount: 0,
          likeCount: 0,
          uniqueViewCount: 0,
          createdAt: 1000 + i,
          updatedAt: 1000 + i,
        });
      }
    });

    const result = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "alice",
      paginationOpts: { numItems: 2, cursor: null },
    });

    expect(result.page).toHaveLength(2);
    expect(result.isDone).toBe(false);
    expect(result.continueCursor).toBeDefined();
  });

  it("hydrates author name and avatar from users table", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: "alice",
        displayName: "Alice",
        avatarUrl: "https://example.com/alice.png",
        followerCount: 0,
        followingCount: 0,
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      await ctx.db.insert("posts", {
        title: "Alice's post",
        body: "Body.",
        authorId: "alice",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "alice",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].authorName).toBe("Alice");
    expect(result.page[0].authorAvatarUrl).toBe(
      "https://example.com/alice.png",
    );
  });

  it("returns null authorAvatarUrl when user has no users record", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("posts", {
        title: "Ghost post",
        body: "Body.",
        authorId: "unknown-user",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "unknown-user",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toHaveLength(1);
    expect(result.page[0].authorAvatarUrl).toBeNull();
  });

  it("returns empty page for author with no posts", async () => {
    const t = convexTest(schema, modules);

    const result = await t.query(api.posts.getPostsByAuthorId, {
      authorId: "nobody",
      paginationOpts: { numItems: 10, cursor: null },
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("getPostById returns likeCount when set", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Post with likeCount",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, {
      postId,
    });

    expect(result).not.toBeNull();
    expect(result?.likeCount).toBe(0);
  });

  it("hydrates author name and avatar in getPostById", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: "user-1",
        displayName: "Bob",
        avatarUrl: "https://example.com/bob.png",
        followerCount: 0,
        followingCount: 0,
        publishedPostCount: 0,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      return await ctx.db.insert("posts", {
        title: "Bob's post detail",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.authorName).toBe("Bob");
    expect(result?.authorAvatarUrl).toBe("https://example.com/bob.png");
    expect(result).toHaveProperty("authorExists", true);
  });

  it("returns null author fields in getPostById when the author has no users record", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Ghost post detail",
        body: "Body.",
        authorId: "unknown-user",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result).not.toBeNull();
    expect(result?.authorName).toBeNull();
    expect(result?.authorAvatarUrl).toBeNull();
    expect(result).toHaveProperty("authorExists", false);
  });

  it("reports an existing author even with a blank name and no stored avatar", async () => {
    const t = convexTest(schema, modules);
    const postId = await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        userId: "blank-name-author",
        displayName: "",
        publishedPostCount: 1,
        unreadNotificationCount: 0,
        createdAt: Date.now(),
      });
      return await ctx.db.insert("posts", {
        title: "Existing author",
        body: "Body.",
        authorId: "blank-name-author",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, { postId });
    expect(result).toHaveProperty("authorExists", true);
    expect(result?.authorName).toBe("");
    expect(result?.authorAvatarUrl).toBeNull();
  });

  it("returns isFollowing and isAuthor false in getPostById for anonymous callers", async () => {
    const t = convexTest(schema, modules);

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Anonymous viewer post",
        body: "Body.",
        authorId: "user-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t.query(api.posts.getPostById, { postId });

    expect(result?.isFollowing).toBe(false);
    expect(result?.isAuthor).toBe(false);
  });

  it("marks isFollowing in getPostById when the viewer follows the author", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "detail-follower@example.com");

    const postId = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Followed author post",
        body: "Body.",
        authorId: "author-1",
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("follows", {
        followerId: identity.subject,
        followingId: "author-1",
        createdAt: Date.now(),
      });
      return postId;
    });

    const result = await t
      .withIdentity(identity)
      .query(api.posts.getPostById, { postId });

    expect(result?.isFollowing).toBe(true);
    expect(result?.isAuthor).toBe(false);
  });

  it("marks isAuthor in getPostById when the author views their own post", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "detail-author@example.com");

    const postId = await t.run(async (ctx) => {
      return await ctx.db.insert("posts", {
        title: "Own post",
        body: "Body.",
        authorId: identity.subject,
        tags: [],
        status: "published",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const result = await t
      .withIdentity(identity)
      .query(api.posts.getPostById, { postId });

    expect(result?.isAuthor).toBe(true);
    expect(result?.isFollowing).toBe(false);
  });
});

describe("atomic discovery lifecycle", () => {
  it("paginates only the owner's drafts and resolves stored, absent, and missing covers", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "draft-list@example.com");
    const ids = await t.run(async (ctx) => {
      const stored = await ctx.storage.store(
        new Blob(["cover"], { type: "image/png" }),
      );
      const missing = await ctx.storage.store(
        new Blob(["deleted"], { type: "image/png" }),
      );
      await ctx.storage.delete(missing);
      const base = {
        body: lifecycleBody(),
        tags: [],
        authorId: identity.subject,
        status: "draft" as const,
        commentCount: 0,
        likeCount: 0,
        createdAt: 1,
      };
      const covered = await ctx.db.insert("posts", {
        ...base,
        title: "Covered",
        updatedAt: 3,
        imageStorageId: stored,
      });
      const blank = await ctx.db.insert("posts", {
        ...base,
        title: "Blank",
        updatedAt: 2,
      });
      const deletedCover = await ctx.db.insert("posts", {
        ...base,
        title: "Missing cover",
        updatedAt: 1,
        imageStorageId: missing,
      });
      await ctx.db.insert("posts", {
        ...base,
        title: "Someone else's",
        authorId: "other-owner",
        updatedAt: 5,
      });
      await ctx.db.insert("posts", {
        ...base,
        title: "Published",
        status: "published",
        updatedAt: 4,
        publishedAt: 4,
      });
      return { covered, blank, deletedCover };
    });
    const owner = t.withIdentity(identity);
    const first = await owner.query(api.posts.getDrafts, {
      paginationOpts: { numItems: 2, cursor: null },
    });
    expect(first.page.map((draft) => draft._id)).toEqual([
      ids.covered,
      ids.blank,
    ]);
    expect(first.page[0].imageUrl).toEqual(
      expect.stringMatching(/^https?:\/\//),
    );
    expect(first.page[1].imageUrl).toBeNull();
    expect(first.isDone).toBe(false);
    const second = await owner.query(api.posts.getDrafts, {
      paginationOpts: { numItems: 2, cursor: first.continueCursor },
    });
    expect(second.page).toMatchObject([
      { _id: ids.deletedCover, imageUrl: null },
    ]);
    expect(second.isDone).toBe(true);
    expect(
      (
        await t.query(api.posts.getDrafts, {
          paginationOpts: { numItems: 12, cursor: null },
        })
      ).page,
    ).toEqual([]);
  });

  it("saves drafts without creating Discover or Search rows", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(t, "draft-lifecycle@example.com");
    const proposal = {
      title: "Draft only",
      body: lifecycleBody(),
      tags: ["Technology"],
    };
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "draft-lifecycle",
        operationKind: "save-draft",
        proposal,
      });

    const result = await t
      .withIdentity(identity)
      .mutation(api.posts.saveDraft, {
        attemptId: attempt.attemptId,
        proposal,
      });

    expect(result.kind).toBe("succeeded");
    await expect(
      t.run(async (ctx) => ({
        posts: await ctx.db.query("posts").collect(),
        summaries: await ctx.db.query("discoverPosts").collect(),
        search: await ctx.db.query("discoverPostSearch").collect(),
        topics: await ctx.db.query("discoverPostTopics").collect(),
        topicStats: await ctx.db.query("topicStats").collect(),
      })),
    ).resolves.toMatchObject({
      posts: [{ status: "draft" }],
      summaries: [],
      search: [],
      topics: [],
      topicStats: [],
    });
  });

  it("creates source, compact, Search, and topic projections atomically on publication", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(
      t,
      "publish-lifecycle@example.com",
    );
    const proposal = {
      title: "Published lifecycle",
      imageStorageId: await createClaimedCover(t, identity.subject),
      body: lifecycleBody(
        "This publication has enough content to pass validation.",
      ),
      tags: ["Technology", "Design"],
    };
    const attempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "publish-lifecycle",
        operationKind: "publish",
        proposal,
      });

    const result = await t
      .withIdentity(identity)
      .mutation(api.posts.publishPost, {
        attemptId: attempt.attemptId,
        proposal,
      });

    expect(result.kind).toBe("succeeded");
    const state = await t.run(async (ctx) => ({
      posts: await ctx.db.query("posts").collect(),
      summaries: await ctx.db.query("discoverPosts").collect(),
      search: await ctx.db.query("discoverPostSearch").collect(),
      topics: await ctx.db.query("discoverPostTopics").collect(),
      topicStats: await ctx.db.query("topicStats").collect(),
    }));
    expect(state.posts).toHaveLength(1);
    expect(state.posts[0]).toMatchObject({
      status: "published",
      tags: proposal.tags,
    });
    expect(state.summaries).toHaveLength(1);
    expect(state.search).toHaveLength(1);
    expect(state.search[0].searchableText).toContain("This publication");
    expect(state.topics.map((row) => row.tag).sort()).toEqual([
      "Design",
      "Technology",
    ]);
    expect(
      state.topicStats
        .map(({ tag, publishedCount }) => ({ tag, publishedCount }))
        .sort((a, b) => a.tag.localeCompare(b.tag)),
    ).toEqual([
      { tag: "Design", publishedCount: 1 },
      { tag: "Technology", publishedCount: 1 },
    ]);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
  });

  it("replaces all published projections and topic rows on update", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(
      t,
      "update-lifecycle@example.com",
    );
    const initialProposal = {
      title: "Initial lifecycle",
      imageStorageId: await createClaimedCover(t, identity.subject),
      body: lifecycleBody("The initial published body is long enough."),
      tags: ["Technology"],
    };
    const initialAttempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "update-lifecycle-publish",
        operationKind: "publish",
        proposal: initialProposal,
      });
    const published = await t
      .withIdentity(identity)
      .mutation(api.posts.publishPost, {
        attemptId: initialAttempt.attemptId,
        proposal: initialProposal,
      });
    expect(published.kind).toBe("succeeded");
    if (published.kind !== "succeeded") return;

    const updatedProposal = {
      title: "Updated lifecycle",
      imageStorageId: initialProposal.imageStorageId,
      body: lifecycleBody("The replacement body contains the updated marker."),
      tags: ["Design"],
    };
    const updateAttempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "update-lifecycle-update",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal: updatedProposal,
      });
    const updated = await t
      .withIdentity(identity)
      .mutation(api.posts.updatePublishedPost, {
        attemptId: updateAttempt.attemptId,
        proposal: updatedProposal,
      });
    expect(updated.kind).toBe("succeeded");

    const state = await t.run(async (ctx) => ({
      post: await ctx.db.get(published.postId),
      summary: await ctx.db
        .query("discoverPosts")
        .withIndex("by_postId", (q) => q.eq("postId", published.postId))
        .unique(),
      search: await ctx.db
        .query("discoverPostSearch")
        .withIndex("by_postId", (q) => q.eq("postId", published.postId))
        .unique(),
      topics: await ctx.db
        .query("discoverPostTopics")
        .withIndex("by_postId", (q) => q.eq("postId", published.postId))
        .collect(),
      topicStats: await ctx.db.query("topicStats").collect(),
    }));
    expect(state.post).toMatchObject({
      title: updatedProposal.title,
      tags: ["Design"],
    });
    expect(state.summary).toMatchObject({
      title: updatedProposal.title,
      tags: ["Design"],
    });
    expect(state.search).toMatchObject({ title: updatedProposal.title });
    expect(state.search?.searchableText).toContain("updated marker");
    expect(state.search?.searchableText).not.toContain(
      "initial published body",
    );
    expect(state.topics.map((row) => row.tag)).toEqual(["Design"]);
    expect(
      state.topicStats
        .map(({ tag, publishedCount }) => ({ tag, publishedCount }))
        .sort((a, b) => a.tag.localeCompare(b.tag)),
    ).toEqual([
      { tag: "Design", publishedCount: 1 },
      { tag: "Technology", publishedCount: 0 },
    ]);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
  });

  it("repairs both projections after an authenticated profile rename", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(
      t,
      "rename-lifecycle@example.com",
    );
    const postId = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Rename lifecycle",
        body: lifecycleBody("A published body for the rename lifecycle."),
        tags: [],
        authorId: identity.subject,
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
        title: "Rename lifecycle",
        bodyText: "A published body for the rename lifecycle.",
        authorId: identity.subject,
        authorName: "Lifecycle owner",
        tags: [],
        publishedAt: 1,
        commentCount: 0,
        likeCount: 0,
      });
      await ctx.db.insert("discoverPostSearch", {
        postId,
        title: "Rename lifecycle",
        authorId: identity.subject,
        authorName: "Lifecycle owner",
        searchableText:
          "Rename lifecycle\nA published body for the rename lifecycle.\nLifecycle owner",
      });
      return postId;
    });

    const editorBefore = await t
      .withIdentity(identity)
      .query(api.profiles.getEditorProfile, {});
    await t.withIdentity(identity).mutation(api.profiles.updateIdentity, {
      expectedRevision: editorBefore!.identityRevision,
      identity: {
        ...editorBefore!.identity,
        displayName: "Renamed author",
        bio: "Updated profile",
      },
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const state = await t.run(async (ctx) => ({
      user: await ctx.db
        .query("users")
        .withIndex("by_userId", (q) => q.eq("userId", identity.subject))
        .unique(),
      summary: await ctx.db
        .query("discoverPosts")
        .withIndex("by_postId", (q) => q.eq("postId", postId))
        .unique(),
      search: await ctx.db
        .query("discoverPostSearch")
        .withIndex("by_postId", (q) => q.eq("postId", postId))
        .unique(),
    }));
    expect(state.user?.displayName).toBe("Renamed author");
    expect(state.summary?.authorName).toBe("Renamed author");
    expect(state.search?.authorName).toBe("Renamed author");
    expect(state.search?.searchableText).toContain("Renamed author");
    expect(state.search?.searchableText).not.toContain("Lifecycle owner");
  });

  it("updates all projections with a 150,000-code-point Japanese body", async () => {
    const t = convexTest(schema, modules);
    const identity = await createPostTestUser(
      t,
      "capacity-lifecycle@example.com",
    );
    const initialProposal = {
      title: "Stable lifecycle",
      imageStorageId: await createClaimedCover(t, identity.subject),
      body: lifecycleBody(
        "The old body remains public after a rejected update.",
      ),
      tags: ["Technology"],
    };
    const initialAttempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "capacity-lifecycle-publish",
        operationKind: "publish",
        proposal: initialProposal,
      });
    const published = await t
      .withIdentity(identity)
      .mutation(api.posts.publishPost, {
        attemptId: initialAttempt.attemptId,
        proposal: initialProposal,
      });
    expect(published.kind).toBe("succeeded");
    if (published.kind !== "succeeded") return;

    const boundaryBody = "界".repeat(150_000);
    const boundaryProposal = {
      title: "Japanese lifecycle boundary",
      imageStorageId: initialProposal.imageStorageId,
      body: lifecycleBody(boundaryBody),
      tags: ["Design"],
    };
    const updateAttempt = await t
      .withIdentity(identity)
      .mutation(api.writeAttempts.reserveAttempt, {
        clientRequestId: "capacity-lifecycle-update",
        operationKind: "update-post",
        postId: published.postId,
        expectedUpdatedAt: published.updatedAt,
        proposal: boundaryProposal,
      });
    const updated = await t
      .withIdentity(identity)
      .mutation(api.posts.updatePublishedPost, {
        attemptId: updateAttempt.attemptId,
        proposal: boundaryProposal,
      });

    expect(updated).toMatchObject({ kind: "succeeded", status: "published" });
    await expect(
      t.run(async (ctx) => ({
        post: await ctx.db.get(published.postId),
        summary: await ctx.db
          .query("discoverPosts")
          .withIndex("by_postId", (q) => q.eq("postId", published.postId))
          .unique(),
        search: await ctx.db
          .query("discoverPostSearch")
          .withIndex("by_postId", (q) => q.eq("postId", published.postId))
          .unique(),
        topics: await ctx.db
          .query("discoverPostTopics")
          .withIndex("by_postId", (q) => q.eq("postId", published.postId))
          .collect(),
        topicStats: await ctx.db.query("topicStats").collect(),
      })),
    ).resolves.toMatchObject({
      post: {
        title: boundaryProposal.title,
        body: JSON.stringify({
          format: "blocknote@1",
          blocks: [
            {
              type: "paragraph",
              props: {
                backgroundColor: "default",
                textColor: "default",
                textAlignment: "left",
              },
              content: [{ type: "text", text: boundaryBody }],
            },
          ],
        }),
        tags: boundaryProposal.tags,
      },
      summary: { title: boundaryProposal.title },
      search: {
        title: boundaryProposal.title,
        searchableText: expect.stringContaining(boundaryBody),
      },
      topics: [expect.objectContaining({ tag: "Design" })],
      topicStats: [
        expect.objectContaining({ tag: "Technology", publishedCount: 0 }),
        expect.objectContaining({ tag: "Design", publishedCount: 1 }),
      ],
    });
  });
});
