import { chargeGuest } from "./guestUploads";
import { sourceValidator } from "./avatarSource";
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";

export async function avatarUrl(
  ctx: Pick<QueryCtx, "storage">,
  user?: Doc<"users"> | null,
) {
  return (
    (user?.avatarStorageId &&
      (await ctx.storage.getUrl(user.avatarStorageId))) ??
    user?.avatarUrl ??
    null
  );
}
export async function avatarOwned(
  ctx: Pick<QueryCtx, "db">,
  id: Id<"_storage">,
) {
  return !!(
    (await ctx.db
      .query("users")
      .withIndex("by_avatar", (q) => q.eq("avatarStorageId", id))
      .first()) ||
    (await ctx.db
      .query("avatarClaims")
      .withIndex("by_storage", (q) => q.eq("storageId", id))
      .first())
  );
}
async function reclaim(ctx: MutationCtx, id: Id<"_storage">) {
  if (await avatarOwned(ctx, id)) return;
  const source = await ctx.db
    .query("avatarSources")
    .withIndex("by_storage", (q) => q.eq("storageId", id))
    .unique();
  if (source) await ctx.db.delete(source._id);
  if (await ctx.db.system.get("_storage", id)) await ctx.storage.delete(id);
}
export const register = internalMutation({
  args: {
    source: v.optional(sourceValidator),
    owner: v.string(),
    storageId: v.id("_storage"),
  },
  returns: v.id("avatarClaims"),
  handler: async (ctx, args) => {
    const createdAt = Date.now(),
      expiresAt = createdAt + 3600000;
    const file = await ctx.db.system.get("_storage", args.storageId);
    if (!file) throw new ConvexError("Photo unavailable.");
    await chargeGuest(
      ctx,
      args.owner,
      file.size + (args.source?.bytes.byteLength ?? 0),
    );
    if (args.source)
      await ctx.db.insert("avatarSources", {
        source: args.source,
        storageId: args.storageId,
      });
    const id = await ctx.db.insert("avatarClaims", {
      owner: args.owner,
      storageId: args.storageId,
      createdAt,
      expiresAt,
    });
    await ctx.scheduler.runAt(expiresAt, internal.avatars.expire, { id });
    return id;
  },
});
export const expire = internalMutation({
  args: { id: v.id("avatarClaims") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const claim = await ctx.db.get(id);
    if (claim && claim.expiresAt <= Date.now()) {
      await ctx.db.delete(id);
      await reclaim(ctx, claim.storageId);
    }
    return null;
  },
});
export async function changeAvatar(
  ctx: MutationCtx,
  user: Doc<"users">,
  id: Id<"avatarClaims"> | null,
) {
  const claim = id ? await ctx.db.get(id) : null;
  if (
    id &&
    (!claim ||
      claim.owner !== user.userId ||
      claim.expiresAt <= Date.now() ||
      !(await ctx.db.system.get("_storage", claim.storageId)))
  )
    throw new ConvexError("Photo unavailable. Please try again.");
  if (claim) await ctx.db.delete(claim._id);
  await ctx.db.patch(user._id, { avatarStorageId: claim?.storageId });
  if (user.avatarStorageId) await reclaim(ctx, user.avatarStorageId);
}
