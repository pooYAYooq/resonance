import { describe, expect, it } from "vitest";
import type { Id } from "./_generated/dataModel";
import { commentOrderKey } from "./commentOrder";

describe("comment ordering key", () => {
  it("distinguishes comments sharing the exact system creation time", () => {
    const first = commentOrderKey("comment-a" as Id<"comments">, 1700000000000);
    const second = commentOrderKey(
      "comment-b" as Id<"comments">,
      1700000000000,
    );
    expect(first).not.toBe(second);
    expect(first < second).toBe(true);
  });
});
