"use node";
import { hasImageSignature } from "../lib/inline-image";
import { sourceValidator } from "./avatarSource";
import { assertStillImage } from "../lib/still-image";
import sharp from "sharp";
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

export async function validateAvatar(bytes: ArrayBuffer, source = false) {
  try {
    if (!bytes.byteLength || bytes.byteLength > (source ? 768 * 1024 : 1048576))
      throw Error();
    const data = new Uint8Array(bytes);
    const type = ["image/jpeg", "image/png", "image/webp"].find((mime) =>
      hasImageSignature(mime, data),
    );
    if (!type) throw Error();
    assertStillImage(data, type);
    const image = sharp(Buffer.from(bytes), {
      limitInputPixels: source ? 2048 * 2048 : 512 * 512,
      failOn: "warning",
    });
    const { width, height, format, pages } = await image.metadata();
    if (
      type !== "image/" + format ||
      (source
        ? Math.max(width, height) > 2048
        : width !== height || width > 512) ||
      (pages ?? 1) > 1
    )
      throw Error();
    await image.raw().toBuffer();
    return type;
  } catch {
    throw new ConvexError("Invalid profile photo");
  }
}
export const upload = action({
  args: { bytes: v.bytes(), source: v.optional(sourceValidator) },
  returns: v.id("avatarClaims"),
  handler: async (ctx, { bytes, source }): Promise<Id<"avatarClaims">> => {
    const user = await ctx.runQuery(api.users.getCurrentUser, {});
    if (!user) throw new ConvexError("Unauthorized");
    const type = await validateAvatar(bytes);
    if (source) {
      const { x, y, width, height } = source.framing;
      if (
        ![x, y, width, height].every(Number.isFinite) ||
        x < 0 ||
        y < 0 ||
        width <= 0 ||
        height <= 0 ||
        x + width > 100.001 ||
        y + height > 100.001 ||
        source.type !== (await validateAvatar(source.bytes, true))
      )
        throw new ConvexError("Invalid photo source");
    }
    const storageId = await ctx.storage.store(new Blob([bytes], { type }));
    try {
      return await ctx.runMutation(internal.avatars.register, {
        owner: user.userId,
        source,
        storageId,
      });
    } catch (error) {
      await ctx.storage.delete(storageId);
      throw error;
    }
  },
});
