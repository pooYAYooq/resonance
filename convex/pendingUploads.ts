import { chargeGuest } from "./guestUploads";
import { avatarOwned } from "./avatars";
import { internal } from "./_generated/api";
import {
  action,
  internalMutation,
  type ActionCtx,
  type MutationCtx,
  mutation,
} from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { authComponent } from "./auth";
import type { Id } from "./_generated/dataModel";
import {
  hasImageSignature,
  isAllowedBlockNoteFile,
  isAllowedInlineImageType,
  MAX_BLOCKNOTE_FILE_SIZE_BYTES,
  MEDIA_HEADER_BYTES,
} from "../lib/inline-image";
import {
  hasActiveSessionMediaClaim,
  releaseSessionClaim,
} from "./sessionMediaClaims";

export const PENDING_UPLOAD_TTL_MS = 60 * 60 * 1000;
const CLEANUP_BATCH_SIZE = 100;
const MAX_CLEANUP_REQUEST_SIZE = 100;
const CLEANUP_LEASE_MS = 30 * 60 * 1000;

async function deleteStorageIfUnclaimed(
  ctx: Pick<MutationCtx, "db" | "storage">,
  storageId: Id<"_storage"> | undefined,
): Promise<void> {
  if (storageId === undefined) return;
  if (await avatarOwned(ctx, storageId)) return;
  if (await hasActiveSessionMediaClaim(ctx, storageId)) return;
  const claims = await ctx.db
    .query("pendingUploads")
    .withIndex("by_storageId", (q) => q.eq("storageId", storageId))
    .take(1);
  if (claims.length === 0) await ctx.storage.delete(storageId);
}

/**
 * Requires an authenticated user or throws an error.
 *
 * @param ctx - Mutation context
 * @returns The authenticated user
 * @throws ConvexError if not authenticated
 */
const requireAuthUser = async (ctx: MutationCtx) => {
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user) {
    throw new ConvexError("Unauthorized");
  }
  return user;
};

/**
 * Validates an uploaded BlockNote file against the safe media policy: a known
 * media type and a nonzero size within the limit, plus, for images, leading
 * bytes that match the declared type. Declared metadata alone cannot prove the
 * bytes render, so the stored image signature is checked as well.
 *
 * @param ctx - Mutation context
 * @param storageId - The storage ID to validate
 * @param createdAt - Expected minimum creation time
 * @param now - Current timestamp
 * @param header - Leading bytes of the stored object
 * @returns True if the upload is acceptable
 */
const isAcceptedUpload = async (
  ctx: MutationCtx,
  storageId: Id<"_storage">,
  createdAt: number,
  now: number,
  header: Uint8Array,
) => {
  const metadata = await getStorageObjectForSession(
    ctx,
    storageId,
    createdAt,
    now,
  );
  if (!metadata || !metadata.contentType) return false;
  if (!isAllowedBlockNoteFile(metadata.contentType)) return false;
  if (metadata.size <= 0 || metadata.size > MAX_BLOCKNOTE_FILE_SIZE_BYTES) {
    return false;
  }
  return (
    !isAllowedInlineImageType(metadata.contentType) ||
    hasImageSignature(metadata.contentType, header)
  );
};

const getStorageObjectForSession = async (
  ctx: MutationCtx,
  storageId: Id<"_storage">,
  createdAt: number,
  now: number,
) => {
  if (await avatarOwned(ctx, storageId)) return null;
  const metadata = await ctx.db.system.get("_storage", storageId);
  return metadata &&
    metadata._creationTime >= createdAt &&
    metadata._creationTime <= now
    ? metadata
    : null;
};

export const createPendingUpload = mutation({
  args: {},
  returns: v.object({
    sessionId: v.id("pendingUploads"),
    uploadUrl: v.string(),
    expiresAt: v.number(),
  }),
  handler: async (ctx) => {
    const user = await requireAuthUser(ctx);
    const createdAt = Date.now();
    const expiresAt = createdAt + PENDING_UPLOAD_TTL_MS;
    const guestReservation = user.isAnonymous
      ? await chargeGuest(ctx, user._id)
      : undefined;
    const uploadUrl = await ctx.storage.generateUploadUrl();
    const sessionId = await ctx.db.insert("pendingUploads", {
      guestReservation,
      userId: user._id,
      createdAt,
      expiresAt,
    });

    return { sessionId, uploadUrl, expiresAt };
  },
});

/**
 * Reads the leading bytes of a stored object. Actions are the only runtime that
 * can read stored bytes, so finalization reads the header here and delegates
 * the transactional checks and cleanup to a mutation.
 */
async function readStoredHeader(
  ctx: ActionCtx,
  storageId: Id<"_storage">,
): Promise<ArrayBuffer> {
  const blob = await ctx.storage.get(storageId);
  if (!blob) return new ArrayBuffer(0);
  return await blob.slice(0, MEDIA_HEADER_BYTES).arrayBuffer();
}

/**
 * Verifies an uploaded object's bytes, then finalizes its session. The declared
 * metadata cannot prove the bytes render, so the read happens before the
 * transaction that accepts or reclaims the upload.
 */
export const finalizePendingUpload = action({
  args: {
    sessionId: v.id("pendingUploads"),
    storageId: v.id("_storage"),
  },
  returns: v.object({ accepted: v.boolean() }),
  handler: async (ctx, args) => {
    const header = await readStoredHeader(ctx, args.storageId);
    const result: { accepted: boolean } = await ctx.runMutation(
      internal.pendingUploads.finalizePendingUploadRecord,
      {
        sessionId: args.sessionId,
        storageId: args.storageId,
        header,
      },
    );
    return result;
  },
});

export const finalizePendingUploadRecord = internalMutation({
  args: {
    sessionId: v.id("pendingUploads"),
    storageId: v.id("_storage"),
    header: v.bytes(),
  },
  returns: v.object({ accepted: v.boolean() }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== user._id) {
      throw new ConvexError("Invalid inline upload session");
    }
    const existingClaims = await ctx.db
      .query("pendingUploads")
      .withIndex("by_storageId", (q) => q.eq("storageId", args.storageId))
      .take(2);
    if (existingClaims.some((claim) => claim._id !== args.sessionId)) {
      throw new ConvexError("Invalid inline upload session");
    }
    if (
      session.storageId !== undefined &&
      session.storageId !== args.storageId
    ) {
      throw new ConvexError("Invalid inline upload session");
    }
    if (session.storageId === undefined) {
      await ctx.db.patch(args.sessionId, { storageId: args.storageId });
    }

    const now = Date.now();
    const valid =
      session.expiresAt > now &&
      (await isAcceptedUpload(
        ctx,
        args.storageId,
        session.createdAt,
        now,
        new Uint8Array(args.header),
      ));
    if (valid && session.guestReservation !== undefined) {
      const file = await ctx.db.system.get("_storage", args.storageId);
      const guest = await ctx.db
        .query("guestAccounts")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .unique();
      if (
        !guest ||
        guest.discarding ||
        !file ||
        file.size > session.guestReservation
      ) {
        await ctx.db.delete(args.sessionId);
        await deleteStorageIfUnclaimed(ctx, args.storageId);
        return { accepted: false };
      }
      await ctx.db.patch(guest._id, {
        uploadedBytes:
          (guest.uploadedBytes ?? 0) - session.guestReservation + file.size,
      });
      await ctx.db.patch(args.sessionId, { guestReservation: undefined });
    }
    if (!valid) {
      await ctx.db.delete(args.sessionId);
      await deleteStorageIfUnclaimed(ctx, args.storageId);
      return { accepted: false };
    }

    return { accepted: true };
  },
});

export const cleanupPending = mutation({
  args: {
    uploads: v.array(
      v.object({
        sessionId: v.id("pendingUploads"),
        storageId: v.optional(v.id("_storage")),
      }),
    ),
    /**
     * When provided, live claims for this editor session are released in the
     * same transaction as the cleanup. Combining both makes a failed cleanup
     * leave the claims untouched, so a retry never needs to reactivate a
     * released claim (which the claim mutation refuses by design).
     */
    releaseSessionId: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (args.uploads.length > MAX_CLEANUP_REQUEST_SIZE) {
      throw new ConvexError("Too many inline uploads to clean up");
    }
    const user = await requireAuthUser(ctx);

    for (const upload of args.uploads) {
      const session = await ctx.db.get(upload.sessionId);
      if (!session || session.userId !== user._id) {
        continue;
      }
      if (session.consumedAt !== undefined) {
        continue;
      }
      if (session.postId !== undefined) {
        continue;
      }
      if (args.releaseSessionId !== undefined) {
        const claimStorageId = session.storageId ?? upload.storageId;
        if (claimStorageId !== undefined) {
          await releaseSessionClaim(
            ctx,
            user._id,
            args.releaseSessionId,
            claimStorageId,
          );
        }
      }
      if (session.storageId === undefined) {
        const storageId = upload.storageId;
        if (
          storageId !== undefined &&
          (await getStorageObjectForSession(
            ctx,
            storageId,
            session.createdAt,
            Date.now(),
          ))
        ) {
          await ctx.db.delete(upload.sessionId);
          await deleteStorageIfUnclaimed(ctx, storageId);
          continue;
        }
      }
      await ctx.db.delete(upload.sessionId);
      await deleteStorageIfUnclaimed(
        ctx,
        session.storageId ?? upload.storageId,
      );
    }

    return null;
  },
});

export const cleanupExpired = internalMutation({
  args: {
    cursor: v.union(v.string(), v.null()),
    runId: v.optional(v.id("pendingUploadCleanupLocks")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    let runId = args.runId;
    if (runId === undefined) {
      const existingLock = await ctx.db
        .query("pendingUploadCleanupLocks")
        .withIndex("by_key", (q) => q.eq("key", "pending-inline-uploads"))
        .unique();
      if (existingLock && existingLock.lockedUntil > now) {
        return null;
      }
      if (existingLock) {
        await ctx.db.delete(existingLock._id);
      }
      runId = await ctx.db.insert("pendingUploadCleanupLocks", {
        key: "pending-inline-uploads",
        lockedUntil: now + CLEANUP_LEASE_MS,
      });
    } else {
      const lock = await ctx.db.get(runId);
      if (!lock || lock.lockedUntil <= now) {
        return null;
      }
      await ctx.db.patch(runId, { lockedUntil: now + CLEANUP_LEASE_MS });
    }
    const page = await ctx.db
      .query("pendingUploads")
      .withIndex("by_expiresAt", (q) => q.lte("expiresAt", now))
      .paginate({
        numItems: CLEANUP_BATCH_SIZE,
        maximumRowsRead: CLEANUP_BATCH_SIZE,
        cursor: args.cursor,
      });

    for (const session of page.page) {
      if (session.postId !== undefined) {
        continue;
      }
      if (
        session.storageId !== undefined &&
        (await hasActiveSessionMediaClaim(ctx, session.storageId))
      ) {
        await ctx.db.patch(session._id, {
          expiresAt: now + PENDING_UPLOAD_TTL_MS,
        });
        continue;
      }
      await ctx.db.delete(session._id);
      await deleteStorageIfUnclaimed(ctx, session.storageId);
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.pendingUploads.cleanupExpired, {
        cursor: page.continueCursor,
        runId,
      });
    } else {
      await ctx.db.delete(runId);
    }

    return null;
  },
});
