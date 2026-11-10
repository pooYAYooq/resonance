/** Shared visual treatment for post like and save actions. */
export type PostActionPresentation =
  | "compact"
  | "reader"
  | "collection"
  | "icon";

/**
 * Presentation mapping for post engagement actions. `LikeToggle` also serves
 * comment likes through `LikeButton`, so the mapping is reused beyond posts.
 *
 * `collection` keeps its pre-existing `min-h-10` override for API stability,
 * but the unlayered `.density-target` rule in `app/globals.css` resolves the
 * height to the density minimum rather than 40px. Preserved behaviour; not a
 * supported 40px target.
 */
export function postActionPresentation(
  presentation: PostActionPresentation,
  size: "sm" | "default",
) {
  return {
    variant: presentation === "reader" ? "outline" : "ghost",
    size:
      presentation === "reader"
        ? "lg"
        : presentation === "icon"
          ? "icon-sm"
          : size,
    className: [
      "density-target",
      presentation === "icon" && "density-icon-standard",
      presentation === "collection" && "min-h-10",
    ],
  } as const;
}
