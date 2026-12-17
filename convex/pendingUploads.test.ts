/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { register } from "@convex-dev/better-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, components, internal } from "./_generated/api";
import schema from "./schema";
import { storeTestImage } from "./testUtils/storage";

const modules = import.meta.glob("./**/*.ts");

afterEach(() => vi.useRealTimers());

async function createAuthenticatedTestUser(
  t: ReturnType<typeof convexTest>,
  email: string,
) {
  register(t);
  const identity = await t.run(async (ctx) => {
    const now = Date.now();
    const user = await ctx.runMutation(components.betterAuth.adapter.create, {
      input: {
        model: "user",
        data: {
          name: "Upload owner",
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
  await t.withIdentity(identity).mutation(api.users.syncUser, {});
  return identity;
}

describe("pending upload functions", () => {
  it("rejects unauthenticated session creation", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.pendingUploads.createPendingUpload, {}),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects unauthenticated finalization", async () => {
    const t = convexTest(schema, modules);
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        createdAt: 1,
        expiresAt: 2,
      }),
    );
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );

    await expect(
      t.action(api.pendingUploads.finalizePendingUpload, {
        sessionId,
        storageId,
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects unauthenticated cleanup", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.pendingUploads.cleanupPending, { uploads: [] }),
    ).rejects.toThrow("Unauthorized");
  });

  it("preserves expired claims associated with a draft", async () => {
    const t = convexTest(schema, modules);
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const { postId, claimId } = await t.run(async (ctx) => {
      const postId = await ctx.db.insert("posts", {
        title: "Draft",
        body: "draft body",
        tags: [],
        authorId: "owner-1",
        status: "draft",
        commentCount: 0,
        likeCount: 0,
        uniqueViewCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      const claimId = await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        postId,
        storageId,
        createdAt: 1,
        expiresAt: 1,
      });
      return { postId, claimId };
    });

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });

    const result = await t.run(async (ctx) => ({
      claim: await ctx.db.get(claimId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
      post: await ctx.db.get(postId),
    }));
    expect(result.claim?._id).toBe(claimId);
    expect(result.hasFile).toBe(true);
    expect(result.post?._id).toBe(postId);
  });

  it("rejects unauthenticated cleanup with an uploaded storage ID fallback", async () => {
    const t = convexTest(schema, modules);
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        createdAt: 1,
        expiresAt: 2,
      }),
    );
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );

    await expect(
      t.mutation(api.pendingUploads.cleanupPending, {
        uploads: [{ sessionId, storageId }],
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("stores finalized storage IDs and supports the required indexes", async () => {
    const t = convexTest(schema, modules);
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );

    const row = await t.run(async (ctx) => {
      const sessionId = await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        storageId,
        createdAt: 1,
        expiresAt: 2,
      });

      return {
        byStorageId: await ctx.db
          .query("pendingUploads")
          .withIndex("by_storageId", (q) => q.eq("storageId", storageId))
          .unique(),
        byUserId: await ctx.db
          .query("pendingUploads")
          .withIndex("by_userId", (q) => q.eq("userId", "owner-1"))
          .unique(),
        byExpiresAt: await ctx.db
          .query("pendingUploads")
          .withIndex("by_expiresAt", (q) => q.lt("expiresAt", 3))
          .unique(),
        sessionId,
      };
    });

    expect(row.byStorageId?._id).toBe(row.sessionId);
    expect(row.byUserId?._id).toBe(row.sessionId);
    expect(row.byExpiresAt?._id).toBe(row.sessionId);
  });

  it("reclaims an invalid uploaded object and its session", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(t, "owner@example.com");
    const { sessionId } = await t
      .withIdentity(identity)
      .mutation(api.pendingUploads.createPendingUpload, {});
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "text/plain" }),
      ),
    );

    await expect(
      t
        .withIdentity(identity)
        .action(api.pendingUploads.finalizePendingUpload, {
          sessionId,
          storageId,
        }),
    ).resolves.toEqual({ accepted: false });

    await expect(
      t.run(async (ctx) => ({
        session: await ctx.db.get(sessionId),
        hasFile: (await ctx.storage.get(storageId)) !== null,
      })),
    ).resolves.toEqual({ session: null, hasFile: false });
  });

  it("accepts a stored image whose bytes match its declared type", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "signature-ok@example.com",
    );
    const { sessionId } = await t
      .withIdentity(identity)
      .mutation(api.pendingUploads.createPendingUpload, {});
    const storageId = await t.run((ctx) =>
      storeTestImage(
        ctx,
        new Blob(
          [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
          { type: "image/png" },
        ),
      ),
    );

    await expect(
      t
        .withIdentity(identity)
        .action(api.pendingUploads.finalizePendingUpload, {
          sessionId,
          storageId,
        }),
    ).resolves.toEqual({ accepted: true });
  });

  it("reclaims bytes whose signature contradicts the declared image type", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "signature-bad@example.com",
    );
    const { sessionId } = await t
      .withIdentity(identity)
      .mutation(api.pendingUploads.createPendingUpload, {});
    const storageId = await t.run((ctx) =>
      storeTestImage(ctx, new Blob(["not a png"], { type: "image/png" })),
    );

    await expect(
      t
        .withIdentity(identity)
        .action(api.pendingUploads.finalizePendingUpload, {
          sessionId,
          storageId,
        }),
    ).resolves.toEqual({ accepted: false });
  });

  it("reclaims an empty upload even when the declared type is allowed", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "empty-upload@example.com",
    );
    const { sessionId } = await t
      .withIdentity(identity)
      .mutation(api.pendingUploads.createPendingUpload, {});
    const storageId = await t.run((ctx) =>
      storeTestImage(ctx, new Blob([], { type: "image/png" })),
    );

    await expect(
      t
        .withIdentity(identity)
        .action(api.pendingUploads.finalizePendingUpload, {
          sessionId,
          storageId,
        }),
    ).resolves.toEqual({ accepted: false });
  });

  it("reclaims an invalid uploaded object supplied through cleanup fallback", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "fallback-owner@example.com",
    );
    const { sessionId } = await t
      .withIdentity(identity)
      .mutation(api.pendingUploads.createPendingUpload, {});
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(
        new Blob([new Uint8Array([1])], { type: "text/plain" }),
      ),
    );

    await t.withIdentity(identity).mutation(api.pendingUploads.cleanupPending, {
      uploads: [{ sessionId, storageId }],
    });

    await expect(
      t.run(async (ctx) => ({
        session: await ctx.db.get(sessionId),
        hasFile: (await ctx.storage.get(storageId)) !== null,
      })),
    ).resolves.toEqual({ session: null, hasFile: false });
  });

  it("cleans expired files and rows while preserving live sessions", async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();
    const finalizedStorageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const ids = await t.run(async (ctx) => ({
      finalized: await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        storageId: finalizedStorageId,
        createdAt: now - 2,
        expiresAt: now - 1,
      }),
      unfinalized: await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        createdAt: now - 2,
        expiresAt: now - 1,
      }),
      live: await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        createdAt: now,
        expiresAt: now + 60 * 60 * 1000,
      }),
    }));

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });

    const result = await t.run(async (ctx) => ({
      finalized: await ctx.db.get(ids.finalized),
      unfinalized: await ctx.db.get(ids.unfinalized),
      live: await ctx.db.get(ids.live),
      file: await ctx.storage.get(finalizedStorageId),
    }));
    expect(result.finalized).toBeNull();
    expect(result.unfinalized).toBeNull();
    expect(result.live?._id).toBe(ids.live);
    expect(result.file).toBeNull();
  });

  it("preserves storage protected by an active session media claim", async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const ids = await t.run(async (ctx) => {
      const pendingUploadId = await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        storageId,
        createdAt: now - 2,
        expiresAt: now - 1,
      });
      const sessionClaimId = await ctx.db.insert("sessionMediaClaims", {
        userId: "owner-1",
        sessionId: "editor-1",
        storageId,
        createdAt: now - 1,
        renewedAt: now,
        expiresAt: now + 60 * 60 * 1000,
      });
      return { pendingUploadId, sessionClaimId };
    });

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });

    const result = await t.run(async (ctx) => ({
      pendingUpload: await ctx.db.get(ids.pendingUploadId),
      sessionClaim: await ctx.db.get(ids.sessionClaimId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
    }));
    expect(result.pendingUpload?.expiresAt).toBeGreaterThan(Date.now());
    expect(result.sessionClaim?._id).toBe(ids.sessionClaimId);
    expect(result.hasFile).toBe(true);
  });

  it("extends pending authorization while active protection is live", async () => {
    const t = convexTest(schema, modules);
    const now = Date.now();
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const ids = await t.run(async (ctx) => {
      const pendingUploadId = await ctx.db.insert("pendingUploads", {
        userId: "owner-1",
        storageId,
        createdAt: now - 2 * 60 * 60 * 1000,
        expiresAt: now - 1,
      });
      const sessionClaimId = await ctx.db.insert("sessionMediaClaims", {
        userId: "owner-1",
        sessionId: "editor-1",
        storageId,
        createdAt: now - 60 * 60 * 1000,
        renewedAt: now,
        expiresAt: now + 60 * 60 * 1000,
      });
      return { pendingUploadId, sessionClaimId };
    });

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });
    const extended = await t.run(async (ctx) => ({
      pendingUpload: await ctx.db.get(ids.pendingUploadId),
      sessionClaim: await ctx.db.get(ids.sessionClaimId),
    }));
    expect(extended.pendingUpload?.expiresAt).toBeGreaterThan(now);
    expect(extended.sessionClaim?._id).toBe(ids.sessionClaimId);

    await t.run(async (ctx) =>
      ctx.db.patch(ids.sessionClaimId, { expiresAt: Date.now() - 1 }),
    );
    await t.run(async (ctx) =>
      ctx.db.patch(ids.pendingUploadId, { expiresAt: Date.now() - 1 }),
    );
    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });
    const cleaned = await t.run(async (ctx) => ({
      pendingUpload: await ctx.db.get(ids.pendingUploadId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
    }));
    expect(cleaned.pendingUpload).toBeNull();
    expect(cleaned.hasFile).toBe(false);
  });

  it("continues bounded cleanup without deleting another owner's live session", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const now = Date.now();
    const finalizedStorageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );

    const expiredIds = await t.run(async (ctx) => {
      const ids = [];
      for (let index = 0; index < 100; index += 1) {
        ids.push(
          await ctx.db.insert("pendingUploads", {
            userId: "owner-1",
            createdAt: now - 2,
            expiresAt: now - 1,
          }),
        );
      }
      ids.push(
        await ctx.db.insert("pendingUploads", {
          userId: "owner-1",
          storageId: finalizedStorageId,
          createdAt: now - 2,
          expiresAt: now - 1,
        }),
      );
      return ids;
    });
    const liveOtherOwnerId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: "owner-2",
        createdAt: now,
        expiresAt: now + 60 * 60 * 1000,
      }),
    );

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const result = await t.run(async (ctx) => ({
      expired: await Promise.all(expiredIds.map((id) => ctx.db.get(id))),
      liveOtherOwner: await ctx.db.get(liveOtherOwnerId),
      hasFile: (await ctx.storage.get(finalizedStorageId)) !== null,
    }));
    expect(result.expired.every((session) => session === null)).toBe(true);
    expect(result.liveOtherOwner?._id).toBe(liveOtherOwnerId);
    expect(result.hasFile).toBe(false);
  });

  it("releases matching session claims together with the cleaned upload", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "combined-release@example.com",
    );
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        storageId,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60 * 60 * 1000,
      }),
    );
    const { claimId } = await t
      .withIdentity(identity)
      .mutation(api.sessionMediaClaims.claim, {
        sessionId: "editor-1",
        storageId,
      });

    await t.withIdentity(identity).mutation(api.pendingUploads.cleanupPending, {
      uploads: [{ sessionId, storageId }],
      releaseSessionId: "editor-1",
    });

    const result = await t.run(async (ctx) => ({
      session: await ctx.db.get(sessionId),
      claim: await ctx.db.get(claimId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
    }));
    expect(result.session).toBeNull();
    expect(result.hasFile).toBe(false);
    expect(result.claim?.releasedAt).toBeGreaterThan(0);
    expect(result.claim?.expiresAt).toBe(0);
  });

  it("keeps claims and files intact when the combined cleanup request fails", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "combined-rollback@example.com",
    );
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        storageId,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60 * 60 * 1000,
      }),
    );
    const { claimId } = await t
      .withIdentity(identity)
      .mutation(api.sessionMediaClaims.claim, {
        sessionId: "editor-1",
        storageId,
      });
    const tooMany = [
      { sessionId, storageId },
      ...Array.from({ length: 100 }, () => ({ sessionId, storageId })),
    ];

    await expect(
      t.withIdentity(identity).mutation(api.pendingUploads.cleanupPending, {
        uploads: tooMany,
        releaseSessionId: "editor-1",
      }),
    ).rejects.toThrow("Too many inline uploads");

    const result = await t.run(async (ctx) => ({
      session: await ctx.db.get(sessionId),
      claim: await ctx.db.get(claimId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
    }));
    expect(result.session?._id).toBe(sessionId);
    expect(result.hasFile).toBe(true);
    expect(result.claim?.releasedAt).toBeUndefined();
    expect(result.claim?.consumedAt).toBeUndefined();
  });

  it("does not release claims for saved uploads skipped by the cleanup guards", async () => {
    const t = convexTest(schema, modules);
    const identity = await createAuthenticatedTestUser(
      t,
      "combined-consumed@example.com",
    );
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([1])], { type: "image/png" })),
    );
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("pendingUploads", {
        userId: identity.subject,
        storageId,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60 * 60 * 1000,
      }),
    );
    const { claimId } = await t
      .withIdentity(identity)
      .mutation(api.sessionMediaClaims.claim, {
        sessionId: "editor-1",
        storageId,
      });
    await t.run(async (ctx) => {
      await ctx.db.patch(sessionId, { consumedAt: Date.now() });
    });

    await t.withIdentity(identity).mutation(api.pendingUploads.cleanupPending, {
      uploads: [{ sessionId, storageId }],
      releaseSessionId: "editor-1",
    });

    const result = await t.run(async (ctx) => ({
      session: await ctx.db.get(sessionId),
      claim: await ctx.db.get(claimId),
      hasFile: (await ctx.storage.get(storageId)) !== null,
    }));
    expect(result.session?._id).toBe(sessionId);
    expect(result.hasFile).toBe(true);
    expect(result.claim?.releasedAt).toBeUndefined();
  });

  it("isolates a new cleanup run from a stale continuation after lease expiry", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const now = Date.now();

    await t.run(async (ctx) => {
      for (let index = 0; index <= 200; index += 1) {
        await ctx.db.insert("pendingUploads", {
          userId: "owner-1",
          createdAt: now - 2,
          expiresAt: now - 1,
        });
      }
    });

    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });
    const oldLock = await t.run(async (ctx) =>
      ctx.db
        .query("pendingUploadCleanupLocks")
        .withIndex("by_key", (q) => q.eq("key", "pending-inline-uploads"))
        .unique(),
    );
    if (!oldLock) {
      throw new Error("Expected the first cleanup run to acquire a lock");
    }

    await t.run(async (ctx) => {
      await ctx.db.patch(oldLock._id, { lockedUntil: 0 });
    });
    await t.mutation(internal.pendingUploads.cleanupExpired, { cursor: null });

    const newLock = await t.run(async (ctx) =>
      ctx.db
        .query("pendingUploadCleanupLocks")
        .withIndex("by_key", (q) => q.eq("key", "pending-inline-uploads"))
        .unique(),
    );
    expect(newLock).not.toBeNull();
    expect(newLock?._id).not.toBe(oldLock._id);

    await t.mutation(internal.pendingUploads.cleanupExpired, {
      cursor: null,
      runId: oldLock._id,
    });

    const survivingLock = await t.run(async (ctx) =>
      ctx.db.get(newLock?._id ?? oldLock._id),
    );
    expect(survivingLock?._id).toBe(newLock?._id);
    vi.useRealTimers();
  });
});

it("rejects a claimed avatar as post media without destroying the photo", async () => {
  const t = convexTest(schema, modules);
  const identity = await createAuthenticatedTestUser(t, "avatar@example.com");
  const own = t.withIdentity(identity);
  const { sessionId } = await own.mutation(
    api.pendingUploads.createPendingUpload,
    {},
  );
  const storageId = await t.run((ctx) =>
    storeTestImage(
      ctx,
      new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], {
        type: "image/png",
      }),
    ),
  );
  await t.mutation(internal.avatars.register, {
    storageId,
    owner: identity.subject,
  });
  await expect(
    own.action(api.pendingUploads.finalizePendingUpload, {
      sessionId,
      storageId,
    }),
  ).resolves.toEqual({ accepted: false });
  expect(await t.run((ctx) => ctx.storage.getUrl(storageId))).toBeTruthy();
});
