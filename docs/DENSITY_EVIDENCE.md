# Density verification

Density adoption and verification are **in progress**. These observations cover
individual changes, not the complete acceptance matrix. Retest after relevant
code, layout, viewport or interaction changes.

## Intermediate checks, 2026-11-07

Checks used an uncommitted `feat/visual-density` worktree based on
`badd4962680c`. A temporary local webpack development instance used the current
source snapshot because the already-running development server served stale
CSS. The temporary instance and browser tabs were closed after inspection.

- On Blog, sampled save actions measured 44 × 44px at 375px and 767px, and
  36 × 36px at 768px and 1280px with a fine pointer. At 375px the Saved group
  header was 331 × 44px, and the search-clear and search buttons were each
  44 × 44px with an 8px gap. Sampled pages did not overflow horizontally.
- With a coarse primary pointer emulated in Chromium, sampled Blog actions
  measured 44 × 44px at 375px and 1280px and did not overlap the other sampled
  controls. This is not an exhaustive occurrence audit.
- Published management rows measured 16px vertical and 20px horizontal padding
  at 1280px; sampled mobile actions were 44px high at 375px. Notification row
  and toolbar actions measured 44px at 700px; menu items measured 44px high at
  375px. A temporary in-memory follow row with a long actor name had no row
  overflow at 640px or at coarse-pointer 1280px. Sampled hit testing found an
  unobstructed 44 × 44px area of a layered expansion button at coarse-pointer
  700px and 1280px. No fixture was written to Convex.
- At 375px, a temporary editor selection showed the formatting toolbar in two
  rows with sampled controls 44 × 44px, no horizontal overflow, and the toolbar
  above rather than covering the selection. The block-color popover measured
  268px wide; the swatch dots stay 20px inside 44px buttons, and the panel
  remained in the viewport.
- Sampled navbar hit testing measured a 44 × 44px effective mobile notification
  target and a 36 × 36px desktop account target, with navbar heights of 65px
  and 57px respectively. A temporary forced-open Welcome dialog fixture showed
  its close control's effective hit area at 44 × 44px after correcting an
  overlapping content layer; no dismissal was written. A temporary auth-sync
  failure fixture showed a retry hit area of 88 × 45px at 375px without changing
  the toast's layout.
- Focused component runs passed: 67 shared-control tests; 85 management and
  notification tests; 76 editor and navigation tests; 156 auth, profile and
  form tests; and 126 pagination and listing tests. Some component runs emitted
  jsdom's `Not implemented: navigation to another Document` warning. The
  standalone typecheck and lint passed at intermediate snapshots; rerun them
  after the final change.

## Mobile create header overflow, 2026-11-07

PK observed horizontal scrolling and an overflowing "Review for publication"
label on the create page at phone widths. The cause was the shared target class:
its fixed `min-width` sat below the label's min-content and stopped the header's
`flex-1` action row from wrapping, so the row shrank the button to 99.7px while
the nowrap label kept its width. The same rule would affect any flex row that
distributes text controls.

The fix makes the shared target height-only, keeps the square minimum on
`.density-icon-standard` and on dialog close controls, and adds the square
class to the search-clear and block-swatch icon buttons. A headless Chromium
fixture with the mobile Navbar, studio header, live editor and tag grid
measured no horizontal overflow at 320, 360, 375, 390, 414, 640, 700, 767, 768
and 1280px. Header actions measured 44px high below 768px and with a coarse
pointer, and 36px at 768px and above with a fine pointer. At 375px the two
short actions share the first row and the publication action takes the full
second row. This is fixture evidence; the authenticated full-page matrix and
the notification journeys remain open.

On 2026-11-08, the authenticated Create page was sampled at 320, 375,
414 and 700px. The publication action's text fit and the document did not
overflow horizontally at those widths.

The side-menu implementation was measured in a temporary editor fixture at
375px and 1280px, with fine and coarse pointers, in light and dark. At 375px
the editor starts its text 44px from the viewport edge (16px page padding plus
a 28px inline-start inset). The separate add button is hidden and a single
44 x 44px handle fills the gutter at x 0-44. The handle opens a panel inside
the viewport with an in-panel Add block action; the panel locks background
scrolling (`data-scroll-locked`, overflow hidden) while the block list remains
scrollable. Choosing a block closed the panel, inserted a third block, and
restored page scrolling. The earlier close path returned focus to the Open
block menu trigger; the final fix now returns focus to the editor, covered by
the popover-close component test. The headless fixture's animation timeline
was frozen during the final check, so the browser close transition itself was
not re-observed. At 1280px with a fine pointer the original horizontal pair is
shown: a 32 x 32px add button and a 32 x 32px handle in a 64 x 30px menu. These
measurements predate the final swatch-button and panel-widening changes; the
panel is now 268px wide for touch and 240px for wide fine pointers. Both widths
had no horizontal page overflow, and the 375px results repeated in dark mode.
The fixture did not write to Convex. This is fixture evidence; it does not
replace a physical-device touch check.

The formatting-toolbar color trigger retains its original control size at
PK's request and remains a documented touch-target exception. The block-color
dots remain 20px visually but sit inside 36px desktop and 44px touch buttons.
The block handle keeps its compact 32px box at wide layouts with a
fine pointer; at coarse pointer and phone widths it uses the single 44 x 44px
handle. A follow-up coarse-pointer measurement at 767, 768 and 1280px showed
the 44 x 44px handle at x 8-52, 34-78 and 264-308 respectively, with the
separate add button hidden and no page overflow. At 768px with a fine pointer
the compact 32 x 32px add and handle pair returns.

## Public responsive pass, 2026-11-08

Home, Blog, Login, Sign up and a public author profile were rendered in a
headless Chromium session against the running Next.js app at 375px (fine,
coarse and dark) and 1280px (fine and dark). Every page kept its layout width
inside the viewport (375px client width, 363px scroll width; 1280px client
width, 1268px scroll width). At 375px no visible button, menu item, checkbox or
radio measured under 44 x 44px. At 1280px the sampled controls were 36px high,
including the Theme toggle, the 36 x 36px Blog save actions, and the auth form
buttons. The home and Blog background ornaments extend outside the viewport by
design but are clipped and do not add scroll. The authenticated dashboard and
notification surfaces are not covered by this pass.

## Final review fixes, 2026-11-08

The final review found that button-styled links were outside the measured target
set. PostCard's Read More, FeedPostCard's Read, BlogPostCard's Read, the
marketing View All Posts link, the profile Edit Profile link, the author
catalogue Back to profile link and the author not-found Back to blog link now
use the shared height treatment. Sampled Blog Read and Back to blog links
measured 44px high at 375px and 36px at 1280px.

The block-colour dots remain 20px visually but now sit inside 36px desktop and
44px touch buttons; the panel widened to 240px at fine widths and keeps the
268px touch width. Closing the block panel now returns focus to the editor
rather than the handle, so the side menu no longer stays frozen on the block
after an action. Text-bearing Like, Bookmark and Follow actions no longer carry
a square minimum that could stop a flex row from wrapping. The
formatting-toolbar colour trigger keeps its compact size through a
higher-specificity rule and remains the only editor touch-target exception.

## Two-account notification journey, 2026-11-08

Disposable fixture accounts were created on the dev deployment after PK
approved fixture writes: `density-author-1794100865007@example.com`
(`Reso_cjwqpueewq`) and `density-viewer-1794100865007@example.com`
(`Reso_uki8rk3gcu`). The viewer followed the author from the public profile.
The author's bell showed one unread follow notification, and the dashboard
notification list showed the row at 1280px and in the mobile drawer at 375px.
Mark as read cleared the unread count. Delete removed the row and the Undo
action restored it. The notification destination opened
`/u/reso_uki8rk3gcu`. Sampled row actions were 44 x 44px at 375px and
36 x 36px at 1280px; the drawer close, row-action and expand controls measured
44 x 44px at 375px, with no horizontal page overflow. The delete-and-Undo and
mark-as-read results were observed in Chromium against the running app.

## Authenticated occurrence and theme pass, 2026-11-08

The author fixture state was used to render Dashboard, Drafts, Published, Saved,
Liked, Feed, Notifications, Profile edit, Settings and Create at 375px (coarse)
and 1280px, in light and dark. No page exceeded its client width. The pass
found and fixed three remaining groups: the Dashboard preview links, the Profile
edit Add social link and Choose posts triggers, and the Settings Sign Out
button. Those controls now measure 44px high at 375px and 36px at 1280px. The
remaining sub-44px boxes are the notification bell and navbar account trigger,
whose existing pseudo-element hit areas measure 46px and 36/44px, and the
16px checkboxes inside the label-based tag targets. The Create editor
checkboxes are likewise covered by their 44px tag labels.

## Block drag lifecycle, 2026-11-08

In the temporary editor fixture at 1280px, dragging the first paragraph's handle
below the second paragraph reordered the document from
`["First paragraph", "Second paragraph"]` to
`["Second paragraph", "First paragraph"]`. The side menu hid after the drop, the
body was not scroll-locked, and no page errors were raised. This is a sampled
mouse drag, not a physical touch-drag check.

## Mobile follow-up, 2026-11-08

The phone check found that native long-press drag does not reorder blocks
because touch does not emit HTML5 `dragstart`. The mobile block menu now
includes Move up and Move down actions. In a 375px touch fixture, Move down
moved "First paragraph" below "Second paragraph"; both actions measured
242 x 44px, Move up was disabled on the first block, and the panel closed and
unlocked the page. A 1280px mouse drag still reorders the same blocks.

At 375px the authoring header is now static: it starts at y 65 with a 178px
height and, after scrolling 300px, sits at y -235 while the workspace navbar
stays at y 0. At 1280px it remains sticky at y 0 with a 70px height. Nested
blocks are found through their sibling list, and a nested bullet-list Move
down test passes. PK reported the revised mobile behavior worked as expected on
the phone. Native touch drag remains unavailable; the menu actions are the
chosen mobile reordering path.

## Review fix: block panel height, 2026-11-08

Codex found that the expanded block-actions panel could exceed a short
landscape viewport while the modal locked background scrolling, leaving lower
actions unreachable. The panel now uses the Radix available-height variable as
its maximum height with vertical overflow. At 812 x 375 with touch, the panel
measured 375px high with a 373px client height and 554px scroll height; Delete
block remained reachable after scrolling 181px and measured 44px high. No page
errors were raised.

## Review fixes: move boundaries and unmount, 2026-11-08

Codex found that sibling-only move eligibility disagreed with BlockNote's
native movement across nesting boundaries, and that an unmounted side menu could
stay frozen. Move eligibility now derives from `getPrevBlock`, `getNextBlock`
and `getParentBlock`, so a block can still move into a preceding block's
children and back out. Tests cover a top-level block moving up into a parent's
children and a nested block moving down through the menu. The authoring side
menu now unfreezes the extension during unmount, with a regression test for
the hidden-and-frozen state.

## Final checks, 2026-11-08

At the `feat/visual-density` checkpoint, the individual
checks passed: `pnpm check:artifacts`, `pnpm test:tooling` (17 tests),
`pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci` (915 tests),
`pnpm test:component` (119 files, 1216 tests on the isolated rerun),
`pnpm build`, and `pnpm format:check`. Two combined runs hit 5-second timeouts
in the create page exit-save tests under machine load; each timed-out test
passed in isolation and the isolated component run passed all 1216. Treat the
default-timeout suite as load-sensitive until the CI result confirms it.

## Preserved geometry, 2026-11-08

At 1280px a published post's `[data-slot="post-body"]` measured 700px wide with
a 20px top margin between its first two paragraphs. The Create document frame
measured 808px and the BlockNote editor computed 54px inline padding. These
match the spacing contracts; the mobile header change does not alter either.

## Touch writing toolbar, 2026-11-09

This supersedes the touch-handle interaction described above for the current
`feat/visual-interaction-states` revision. The desktop handle and its bounded
panel remain available with a fine pointer.

A temporary local `/editor-preview` route rendered the live BlockNote editor
without writing fixtures; it was removed after inspection. Headless Chromium
used a Pixel 8 mobile identity with touch, a coarse pointer and a 390 x 844
viewport, then a 390 x 500 short viewport. Results:

- The bottom writing toolbar measured 390 x 57px at y 787. Insert block, Format
  text, Block actions, Colors and Dismiss keyboard each measured about 72 x 44px.
- The side menu handle and floating formatting toolbar were absent. The editor
  text, selection and undo/redo controls remained visible above the toolbar.
- The Insert panel measured 374 x 480px (56.9% of the viewport), sitting above
  the toolbar. Searching for `quote` and choosing Quote inserted a quote block
  and closed the panel without changing other blocks. The panel body is the
  bounded scroll region.
- On the first block, Move up was disabled and Move down was enabled. After
  insertion, two consecutive Move down presses kept the actions panel open,
  moved the handled block to the last position and disabled Move down there;
  Move up remained enabled.
- A hardware-keyboard text selection of "First paragraph" survived opening the
  Format panel, applying Bold and switching to Colors. Applying text red and
  background yellow kept the selection text unchanged. Formatting controls
  measured 44 x 44px; colour swatch buttons measured about 63 x 56px with 20px
  dots, visible Default resets and `aria-pressed` on the current choices. A
  collapsed-cursor pass moved the current ring and label from Red to Orange
  immediately.
- At 390 x 500, the colour panel measured 374 x 325px (65% of the viewport), its
  bottom stayed above the toolbar at y 443, and its body scrolled internally
  (232px client height, 347px scroll height, `overflow-y: auto`).
- The dark theme panel used `rgb(36, 36, 36)` with a `rgb(237, 237, 237)`
  heading. No console or page errors were raised.
- At 1280px with a fine pointer, the touch toolbar was absent and the floating
  side menu, block menu and selection formatting toolbar still appeared. At
  1280px with a coarse pointer, the touch toolbar appeared and the side menu
  stayed hidden. No page errors were raised in either pass.

This earlier pass did not exercise a physical software keyboard, native
selection menu, or screen reader. It isolated the editor in a temporary route
rather than the authenticated Create page. Later Android phone observations
and the accepted device-check decisions are recorded in
[interaction evidence](INTERACTION_STATES_EVIDENCE.md#android-phone-follow-up-after-upgrade).

## Current verification limits

Desktop density implementation verification remains complete. The touch editor
has partial Android phone coverage; remaining device and screen-reader gaps and
PK's decision to proceed are recorded in
[interaction evidence](INTERACTION_STATES_EVIDENCE.md#device-acceptance-decision).
