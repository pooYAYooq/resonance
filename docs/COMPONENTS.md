# Shared component treatments

Use the existing shadcn button variants and sizes before adding application
styling. Keep generated `components/ui/` primitives regenerable. Share an
application-level treatment when controls have the same purpose and behavior;
keep context-specific geometry and domain logic with the consumer.

- Like and Bookmark use the shared post-action presentation mapping for compact,
  reader, collection, and icon treatments. Their state, labels, counts, and
  handlers remain separate. Bookmark retains its reader-specific minimum width and uses the square density
  target for its compact icon-only control.
- Comment rows use one open treatment on the article and focused page: 36px
  root avatar, 28px reply avatar, plain teal Author and You labels, equal body
  text sizing for roots and replies, a relative timestamp permalink, and a More
  menu containing Start from here, Copy link, Edit, and Delete. Start from here
  opens the selected comment’s focused conversation. The focused page owns a header
  Copy link and a compact post-cover thumbnail with the standard fallback. Warm thread controls and an inline selected-comment label provide
  accents without row backgrounds or decorative thread rules.
- Draft and published management rows share action-group, edit, and delete
  styling. Each row owns its links, deletion state, focus handling, and layout.
- Linked tags and static tag labels retain their different link semantics;
  card, notification, and collection structures retain their existing content
  and interaction contracts. The comment structure is described above.

[Spacing](SPACING.md) and [Density](DENSITY.md) document protected reader and
editor geometry, navigation optical offsets, Welcome dialog, and row-specific
spacing. [Interaction evidence](INTERACTION_STATES_EVIDENCE.md) records the
existing interaction checks and gaps. These exceptions are not a new visual
system or permission to change the layout.

## Verification, 2026-11-11

Verified revision: the component changes on `feat/visual-components` based on
`616e45b6d489363cdfdd149320156fa74eece726`. Chromium covered the public reader
Like and Save controls, authenticated Feed, Saved, Drafts, My Posts and
Notifications surfaces, and the author Follow control in light and dark themes
at 375px and 1280px. The measurement set below was taken after the compact Save
touch-target correction, so it supersedes the earlier pre-correction readings.

| Surface                    | 375px               | 1280px             |
| -------------------------- | ------------------- | ------------------ |
| Blog card Save             | 44 × 44             | 36 × 36            |
| Post reader Like / Save    | 104 × 44 / 96 × 44  | 104 × 40 / 96 × 40 |
| Feed card Like / Save      | 54 × 44 / 44 × 44   | 54 × 36 / 38 × 36  |
| Saved card Remove          | 44 × 44             | 36 × 36            |
| Drafts row Resume / Delete | 164 × 44 / 164 × 44 | 77 × 36 / 67 × 36  |
| My Posts row Edit / Delete | 164 × 44 / 164 × 44 | 49 × 36 / 67 × 36  |
| Notification actions       | 44 × 44             | 36 × 36            |
| Author Follow control      | 116 × 44            | 116 × 36           |

These values follow the density rules in [Density](DENSITY.md): standalone
targets reach 44 × 44 below 768px, standard controls keep a 36px desktop
minimum, and the reader controls remain content-sized with a 96px Save minimum
width. Keyboard Tab moved from Resume/Edit to Delete and reached each post
action; every focused application control matched `:focus-visible` with the
theme outline in both themes. No post actions or deletion were performed. The
2026-11-15 workspace pass confirmed that published-row tags now wrap at 320px
and 375px; the earlier fixture cover loading failure was not reproduced. See
[workspace mobile evidence](WORKSPACE_MOBILE_EVIDENCE.md). The `collection` presentation has no
production call site, so only its source contract covers it. Management rows
keep their pre-existing `min-h-11` / `sm:min-h-8` utilities, but the unlayered
`.density-target` rule wins the cascade, so those utilities do not set the
resolved height; the table records the heights that actually render. Measurement
race: a resize without a reload can report the previous breakpoint's geometry,
so the recorded values come from reloaded pages with the viewport confirmed.
This is not a physical-touch or screen-reader test. Recheck affected surfaces
when action styling, row layout, density rules, or interaction states change.
