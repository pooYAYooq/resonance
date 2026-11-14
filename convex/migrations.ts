import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { commentOrderKey } from "./commentOrder";

export const migrations = new Migrations<DataModel>(components.migrations);

/** Backfill a unique tie-breaker without modifying comment content or ownership. */
export const backfillCommentOrderKeys = migrations.define({
  table: "comments",
  migrateOne: async (ctx, comment) => {
    const key = commentOrderKey(comment._id, comment._creationTime);
    if (comment.orderKey !== key) {
      await ctx.db.patch(comment._id, {
        orderKey: key,
      });
    }
  },
});
