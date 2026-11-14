/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import component from "@convex-dev/migrations/test";
import { runToCompletion } from "@convex-dev/migrations";
import { expect, it } from "vitest";
import { components, internal } from "./_generated/api";
import { commentOrderKey } from "./commentOrder";
import schema from "./schema";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";

const modules = import.meta.glob("./**/*.ts");

it("backfills unique keys without changing comment content", async () => {
  const legacyComments = defineTable(
    schema.tables.comments.validator.extend({
      orderKey: v.optional(v.string()),
    }),
  );
  const legacySchema = defineSchema({
    ...schema.tables,
    comments: legacyComments,
  });
  const t = convexTest(legacySchema, modules);
  component.register(t);
  await t.run(async (ctx) => {
    const postId = await ctx.db.insert("posts", {
      title: "Post",
      body: "Body",
      tags: [],
      authorId: "author",
      status: "published",
      commentCount: 2,
      likeCount: 0,
      createdAt: 1,
      updatedAt: 1,
    });
    // This fixture intentionally models the pre-migration schema.
    const legacy = {
      postId,
      authorId: "reader",
      authorName: "Reader",
      body: "First",
      likeCount: 0,
      createdAt: 1,
    } as unknown as Omit<Doc<"comments">, "_id" | "_creationTime">;
    const first = await ctx.db.insert("comments", legacy);
    const second = await ctx.db.insert("comments", {
      postId,
      authorId: "reader",
      authorName: "Reader",
      body: "Second",
      likeCount: 0,
      createdAt: 1,
      orderKey: "already-present",
    });
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.backfillCommentOrderKeys,
    );
    const a = await ctx.db.get(first);
    const b = await ctx.db.get(second);
    expect(a?.orderKey).toBe(commentOrderKey(first, a!._creationTime));
    expect(a?.body).toBe("First");
    expect(b?.orderKey).toBe(commentOrderKey(second, b!._creationTime));
    expect(b?.body).toBe("Second");
  });
});
