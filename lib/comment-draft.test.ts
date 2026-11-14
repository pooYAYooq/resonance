import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCommentDraft,
  readCommentDraft,
  writeCommentDraft,
} from "./comment-draft";

describe("comment drafts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
  });
  it("keeps drafts scoped to their post and reply target and expires them", () => {
    const storage = new Map<string, string>();
    const store = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
    };
    writeCommentDraft(store, "post", "reply", "hello");
    expect(readCommentDraft(store, "post", "reply")).toBe("hello");
    expect(readCommentDraft(store, "post", undefined)).toBe("");
    vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1);
    expect(readCommentDraft(store, "post", "reply")).toBe("");
    clearCommentDraft(store, "post", "reply");
    vi.useRealTimers();
  });
});
