import { ConvexError } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import { MAX_BLOCKNOTE_FILE_SIZE_BYTES } from "../lib/inline-image";

const GUEST_UPLOAD_LIMIT_MIB = 50;
export const GUEST_UPLOAD_LIMIT = GUEST_UPLOAD_LIMIT_MIB * 1024 * 1024;
export const quotaError = `Guest upload limit reached (${GUEST_UPLOAD_LIMIT_MIB} MiB).`;

// Reserve before issuing a direct upload URL. Abandoned URLs remain charged
// because they can still be used even if the client cancels the session.
export async function chargeGuest(
  ctx: MutationCtx,
  userId: string,
  actualBytes?: number,
) {
  const guest = await ctx.db
    .query("guestAccounts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!guest) return;
  const used = guest.uploadedBytes ?? 0;
  const charge =
    actualBytes ??
    Math.min(MAX_BLOCKNOTE_FILE_SIZE_BYTES, GUEST_UPLOAD_LIMIT - used);
  if (guest.discarding || charge <= 0 || used + charge > GUEST_UPLOAD_LIMIT)
    throw new ConvexError(quotaError);
  await ctx.db.patch(guest._id, { uploadedBytes: used + charge });
  return charge;
}
