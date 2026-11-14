type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const MAX_AGE = 24 * 60 * 60 * 1000;
export function selectCommentDraftOwner(store: Storage, owner: string) {
  const previous = store.getItem("comment-draft-owner");
  if (previous && previous !== owner) {
    for (let i = store.length - 1; i >= 0; i--) {
      const item = store.key(i);
      if (!item?.startsWith("comment-draft:")) continue;
      try {
        const parts: unknown = JSON.parse(item.slice("comment-draft:".length));
        if (
          Array.isArray(parts) &&
          typeof parts[0] === "string" &&
          parts[0].startsWith(`${previous}:`)
        )
          store.removeItem(item);
      } catch {
        /* leave unrelated entries alone */
      }
    }
  }
  store.setItem("comment-draft-owner", owner);
}
function key(postId: string, replyToId?: string) {
  return `comment-draft:${JSON.stringify([postId, replyToId ?? null])}`;
}
export function commentDraftSnapshot(
  store: DraftStorage,
  postId: string,
  replyToId?: string,
) {
  return store.getItem(key(postId, replyToId));
}
export function clearCommentDraft(
  store: DraftStorage,
  postId: string,
  replyToId?: string,
) {
  store.removeItem(key(postId, replyToId));
}
export function writeCommentDraft(
  store: DraftStorage,
  postId: string,
  replyToId: string | undefined,
  body: string,
) {
  if (!body) return clearCommentDraft(store, postId, replyToId);
  store.setItem(
    key(postId, replyToId),
    JSON.stringify({
      body,
      savedAt: Date.now(),
      revision: Array.from(crypto.getRandomValues(new Uint32Array(4))).join(
        "-",
      ),
    }),
  );
}
export function readCommentDraft(
  store: DraftStorage,
  postId: string,
  replyToId?: string,
): string {
  const raw = store.getItem(key(postId, replyToId));
  if (!raw) return "";
  try {
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      "body" in value &&
      "savedAt" in value &&
      typeof value.body === "string" &&
      typeof value.savedAt === "number" &&
      Date.now() - value.savedAt <= MAX_AGE
    )
      return value.body;
  } catch {
    /* discard invalid storage */
  }
  clearCommentDraft(store, postId, replyToId);
  return "";
}
