import { v } from "convex/values";

export const sourceValidator = v.object({
  bytes: v.bytes(),
  type: v.string(),
  framing: v.object({
    x: v.number(),
    y: v.number(),
    width: v.number(),
    height: v.number(),
  }),
});
