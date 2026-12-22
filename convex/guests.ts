import type { Doc } from "./_generated/dataModel";
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent } from "./auth";
import { findClaim } from "./usernameModel";
import { changeAvatar } from "./avatars";
import { deleteDraftForOwner, deletePublishedPostForOwner } from "./posts";
import { deleteCommentForOwner } from "./comments";
import { incrementAuthorAnalytics } from "./analytics";
import { updateDiscoverPostEngagement } from "./discoverProjection";

export const listGuests = internalQuery({
  args: {},
  returns: v.array(
    v.object({
      userId: v.string(),
      username: v.optional(v.string()),
      expiresAt: v.number(),
      discarding: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    const rows = await ctx.db
      .query("guestAccounts")
      .withIndex("by_expiry")
      .take(100);
    return Promise.all(
      rows.map(async ({ userId, expiresAt, discarding }) => ({
        userId,
        expiresAt,
        discarding,
        username: (
          await ctx.db
            .query("users")
            .withIndex("by_userId", (q) => q.eq("userId", userId))
            .unique()
        )?.username,
      })),
    );
  },
});

async function queueCleanup(
  ctx: MutationCtx,
  guest: Doc<"guestAccounts">,
  delay = 0,
) {
  const cleanupJob = await ctx.scheduler.runAfter(
    delay,
    internal.guests.continueDiscard,
    { userId: guest.userId },
  );
  await ctx.db.patch(guest._id, { cleanupJob });
}

async function alreadyQueued(ctx: MutationCtx, guest: Doc<"guestAccounts">) {
  if (!guest.cleanupJob) return false;
  const job = await ctx.db.system.get("_scheduled_functions", guest.cleanupJob);
  return job?.state.kind === "pending" || job?.state.kind === "inProgress";
}

export const discardExpired = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { cursor }) => {
    const batch = await ctx.db
      .query("guestAccounts")
      .withIndex("by_expiry", (q) => q.lte("expiresAt", Date.now()))
      .paginate({ cursor: cursor ?? null, numItems: 50 });
    for (const guest of batch.page)
      if (!(await alreadyQueued(ctx, guest))) await queueCleanup(ctx, guest);
    if (!batch.isDone)
      await ctx.scheduler.runAfter(0, internal.guests.discardExpired, {
        cursor: batch.continueCursor,
      });
    return null;
  },
});

// Remove one item per call and reschedule so large guests stay within
// Convex mutation limits while reusing the normal deletion paths.
async function removeActivity(ctx: MutationCtx, id: string) {
  // Drop session media holds first so post and upload cleanup can reclaim files.
  const mediaClaim = await ctx.db
    .query("sessionMediaClaims")
    .withIndex("by_userId", (q) => q.eq("userId", id))
    .first();
  if (mediaClaim) {
    await ctx.db.delete(mediaClaim._id);
    return true;
  }
  const getProfile = (userId: string) =>
    ctx.db
      .query("users")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
  const post = await ctx.db
    .query("posts")
    .withIndex("by_authorId", (q) => q.eq("authorId", id))
    .first();
  if (post) {
    if (post.status === "published")
      await deletePublishedPostForOwner(ctx, { postId: post._id }, id);
    else await deleteDraftForOwner(ctx, { draftId: post._id }, id);
    return true;
  }
  const comment = await ctx.db
    .query("comments")
    .withIndex("by_author_deleted", (q) =>
      q.eq("authorId", id).eq("deletedAt", undefined),
    )
    .first();
  if (comment) {
    if (await ctx.db.get(comment.postId))
      await deleteCommentForOwner(ctx, { commentId: comment._id }, id);
    else await ctx.db.patch(comment._id, { body: "", deletedAt: Date.now() }); // Post deletion owns the remaining thread.
    await ctx.db.patch(comment._id, { authorName: "Guest" });
    return true;
  }
  const like = await ctx.db
    .query("likes")
    .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", id))
    .first();
  if (like) {
    const target = await ctx.db.get(like.postId);
    if (target) {
      const likeCount = target.likeCount - 1;
      await ctx.db.patch(target._id, { likeCount });
      await updateDiscoverPostEngagement(ctx, target._id, { likeCount });
      await incrementAuthorAnalytics(ctx, target.authorId, "likesReceived", -1);
    }
    await ctx.db.delete(like._id);
    return true;
  }
  const reaction = await ctx.db
    .query("commentLikes")
    .withIndex("by_user", (q) => q.eq("userId", id))
    .first();
  if (reaction) {
    const target = await ctx.db.get(reaction.commentId);
    if (target && !target.deletedAt)
      await ctx.db.patch(target._id, { likeCount: target.likeCount - 1 });
    await ctx.db.delete(reaction._id);
    return true;
  }
  const follow =
    (await ctx.db
      .query("follows")
      .withIndex("by_followerId_and_followingId", (q) => q.eq("followerId", id))
      .first()) ??
    (await ctx.db
      .query("follows")
      .withIndex("by_followingId", (q) => q.eq("followingId", id))
      .first());
  if (follow) {
    const outgoing = follow.followerId === id;
    const other = await getProfile(
      outgoing ? follow.followingId : follow.followerId,
    );
    const key = outgoing ? "followerCount" : "followingCount";
    if (other)
      await ctx.db.patch(other._id, {
        [key]: Math.max(0, (other[key] ?? 0) - 1),
      });
    await ctx.db.delete(follow._id);
    return true;
  }
  const notice = await ctx.db
    .query("notifications")
    .withIndex("by_actor", (q) => q.eq("actorId", id))
    .first();
  if (notice) {
    const recipient = await getProfile(notice.recipientId);
    if (recipient && notice.readAt === undefined)
      await ctx.db.patch(recipient._id, {
        unreadNotificationCount: Math.max(
          0,
          (recipient.unreadNotificationCount ?? 0) - 1,
        ),
      });
    await ctx.db.delete(notice._id);
    return true;
  }
  const rows = [
    ...(await ctx.db
      .query("notifications")
      .withIndex("by_recipientId_and_createdAt", (q) => q.eq("recipientId", id))
      .take(20)),
    ...(await ctx.db
      .query("bookmarks")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", id))
      .take(20)),
    ...(await ctx.db
      .query("feed")
      .withIndex("by_userId_and_postId", (q) => q.eq("userId", id))
      .take(20)),
    ...(await ctx.db
      .query("followerGrowthDays")
      .withIndex("by_authorId_and_dayStart", (q) => q.eq("authorId", id))
      .take(20)),
  ];
  for (const row of rows) await ctx.db.delete(row._id);
  return rows.length > 0;
}

export const discardGuest = internalMutation({
  args: { userId: v.string() },
  returns: v.null(),
  handler: async (ctx, { userId }) => discard(ctx, userId, false),
});
export const continueDiscard = internalMutation({
  args: { userId: v.string() },
  returns: v.null(),
  handler: async (ctx, { userId }) => discard(ctx, userId, true),
});
async function discard(
  ctx: MutationCtx,
  userId: string,
  continuation: boolean,
): Promise<null> {
  const guest = await ctx.db
    .query("guestAccounts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!guest || (!continuation && (await alreadyQueued(ctx, guest))))
    return null;
  const user = await authComponent.getAnyUserById(ctx, userId);
  if (!user?.isAnonymous)
    throw new ConvexError("Only anonymous guests can be discarded.");
  const adapter = authComponent.adapter(ctx)({});
  if (!guest.discarding) {
    await adapter.deleteMany({
      model: "session",
      where: [{ field: "userId", value: userId }],
    });
    await ctx.db.patch(guest._id, { discarding: true });
  }
  if (await removeActivity(ctx, userId)) {
    await queueCleanup(ctx, guest);
    return null;
  }
  // Post jobs reconcile author analytics before retirement.
  if (
    await ctx.db
      .query("postDeletionJobs")
      .withIndex("by_author", (q) => q.eq("authorId", userId))
      .first()
  ) {
    await queueCleanup(ctx, guest, 10000);
    return null;
  }
  const stats = await ctx.db
    .query("authorAnalytics")
    .withIndex("by_authorId", (q) => q.eq("authorId", userId))
    .unique();
  if (stats) await ctx.db.delete(stats._id);
  const profile = await ctx.db
    .query("users")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  if (profile?.avatarStorageId) await changeAvatar(ctx, profile, null);
  // Provisioning assigns revision one. Preserve any legacy renamed claims
  // under the permanent retirement policy, even if they look generated.
  if (profile?.usernameRevision === 1 && profile.usernameLower) {
    const claim = await findClaim(ctx, profile.usernameLower);
    if (claim?.ownerUserId === userId) await ctx.db.delete(claim._id);
  }
  await adapter.deleteMany({
    model: "account",
    where: [{ field: "userId", value: userId }],
  });
  await adapter.delete({
    model: "user",
    where: [{ field: "_id", value: userId }],
  });
  await ctx.db.delete(guest._id);
  return null;
}
