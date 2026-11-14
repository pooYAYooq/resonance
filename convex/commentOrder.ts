import type { Id } from "./_generated/dataModel";

/** Stable ordering for records created at the same wall-clock instant. */
export function commentOrderKey(id: Id<"comments">, createdAt: number): string {
  return `${createdAt.toFixed(6).padStart(24, "0")}:${id}`;
}
