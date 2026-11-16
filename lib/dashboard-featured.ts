export function parseFeaturedPostIds(raw: string | undefined): string[] {
  if (!raw) return [];

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];

  const postIds = new Set<string>();
  for (const entry of value.slice(0, 3) as unknown[]) {
    // Earlier local configurations include the post ID in an object.
    const id =
      entry && typeof entry === "object" && "postId" in entry
        ? entry.postId
        : entry;
    if (typeof id === "string" && id.trim()) postIds.add(id.trim());
  }
  return [...postIds];
}
