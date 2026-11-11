# Interaction states evidence

Checks for the V1-21 interaction-state audit. This document records observed
results for the revised focus and control states; it is not a WCAG conformance
claim. Page-entry motion is recorded below. The touch editor toolbar is
recorded below and in the linked density evidence.

## Tested revision

- Date: 2026-11-09.
- Branch: `feat/visual-interaction-states`, based on
  `f3269ffb95bd3565fb9ec6cea03f87537f45cc77`, with the interaction-state
  changes applied.
- Local Next.js development server on port 3000, started after clearing
  `.next` so the checked CSS was not served from a stale development cache.
- Chromium through Playwright on Linux, viewports 1280x900 and 375x812, light
  and dark themes. The touch pass used Chromium's `hasTouch` emulation at
  375x812.
- Computed styles were read after disabling transitions and animations in the
  harness. Headless Chromium stalled finite transitions at time zero in this
  environment; the measurements therefore describe settled target states, not
  transition frames.

## Confirmed defects before repair

| Surface                                                      | Defect                                                                                                                                                                                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login and sign-up fields, default buttons                    | The generated primitive tinted its 1px border with `--ring` while the app outline also drew a 2px `--ring` outline with a 2px offset. Both themes showed the same two orange lines separated by a background-coloured gap.                      |
| Login outline button, navbar theme and notification controls | The light theme changed the resting 1px `--input` border to the focus ring colour, adding a second orange line inside the outline.                                                                                                              |
| Editor formatting toolbar                                    | The Paragraph block-type trigger repeated the border-plus-outline pattern. Selected theme controls and BlockNote's paragraph trigger are included in the repaired selector set.                                                                 |
| Workspace sidebar                                            | The first row's focus outline was clipped by the navigation scroll container at its top edge. Rows immediately before the active row had their lower 2px outline covered by the active row's fill. Both were visible in light and dark at 1280. |
| Mobile navigation drawer                                     | The first row (Home when signed out, profile when signed in) was clipped by the drawer's scroll container at 375.                                                                                                                               |
| Settings, account card                                       | At 375, the account email's min-content width pushed the 44px Sign Out button past the card's right edge and the card's `overflow-hidden` clipped it.                                                                                           |
| Editor formatting toolbar, disabled controls                 | Disabled BlockNote ghost controls (Nest block and Unnest block) received the global muted fill and input border instead of the quiet ghost treatment used elsewhere.                                                                            |

Before and after focus measurements for representative controls:

| Control                     | Before                                                          | After                                                    |
| --------------------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| Login email input, light    | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border `--input`          |
| Login default button, light | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border transparent        |
| Login outline button, light | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border `--input`          |
| Invalid login input         | red destructive border under the focus outline                  | unchanged red destructive border under the focus outline |
| Workspace sidebar row       | outline offset 2, overlapped or clipped by the scroll container | outline offset -2, fully inside the 44px row             |
| Editor Paragraph trigger    | border `--ring` plus outline                                    | border `--input` plus outline                            |

## Repairs

- The global keyboard-focus rule keeps one 2px `--ring` outline with a 2px
  offset and clears component ring, inset-ring, and ring-offset shadows.
- Transparent-border buttons keep their transparent border on focus. Outlined
  buttons and border-input controls keep their resting border. Selected
  border-input buttons keep their selected border. Invalid fields keep the
  destructive border so the error state survives focus.
- Workspace and drawer navigation rows use a 2px inset outline, keeping the
  same theme indicator without clipping or overlap.
- The Settings account row now lets the email wrap and keeps the Sign Out
  button inside the card.
- Disabled BlockNote ghost controls keep transparent backgrounds and borders,
  matching the existing disabled ghost treatment.

## Browser results after repair

| Surface / state                                | Result                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Login field and default button, light and dark | One 2px theme outline at offset 2. Field border stayed `--input`; button border stayed transparent.                                                                                                                                                                |
| Login outline button, light and dark           | One theme outline. Border stayed `--input` in light and the dark neutral border in dark.                                                                                                                                                                           |
| Login invalid submit, both themes              | Focus moved to the invalid fields; each kept its destructive border under the orange outline and its error text.                                                                                                                                                   |
| Blog and marketing post cards, light and dark  | Post title, author, tag, Save and Read controls retained one 2px theme outline. The rounded card overflow did not clip the measured title or action focus rings.                                                                                                   |
| Workspace sidebar, 1280, both themes           | Dashboard (first row), Write a Post before the active Drafts row, the active row, and the collapsed active row all measured a 2px outline at offset -2 with no clipped or overlapped edge.                                                                         |
| Mobile drawer, 375, signed out and signed in   | Home and the signed-in profile row retained a fully visible inset outline. The menu trigger measured 44x44.                                                                                                                                                        |
| Settings appearance select                     | One 2px outline; the previous 2px component ring-offset shadow was gone.                                                                                                                                                                                           |
| Settings Sign Out, 375, both themes            | The 88x44 button sat fully inside the 331px card and kept the theme outline.                                                                                                                                                                                       |
| Editor formatting toolbar                      | Paragraph showed its resting border plus one outline; Bold and Colors showed one outer outline; no inner focus border remained.                                                                                                                                    |
| Editor disabled Nest block / Unnest block      | Transparent background and border with muted text.                                                                                                                                                                                                                 |
| Account menu items, workspace sidebar          | Each focused menu item kept the 2px theme outline at offset 2 inside the menu padding; the focus fill was the selected-looking accent background customarily used by the menu.                                                                                     |
| Slash-menu selected option                     | The selected row kept its border, 1px background separation and semibold weight. Its role is a suggestion row rather than an individually tabbed control.                                                                                                          |
| Touch-capable keyboard path, 375               | Keyboard Tab retained visible 2px outlines on the back link, both login fields, the 44px password toggle, and the 44px submit button. Tapping the 44px menu trigger opened the drawer.                                                                             |
| Pointer states                                 | The primary action kept its resting fill, changed to `--primary-hover` on hover and `--primary-pressed` while pressed.                                                                                                                                             |
| Selected states                                | Active navigation uses `aria-current` with a visible marker and fill (marker awaits browser verification); theme buttons expose `aria-pressed` and the selected border/fill; tag checkboxes show the checked icon and border; Like and Save expose `aria-pressed`. |
| Disabled states                                | Disabled controls keep muted text; ghost and BlockNote toolbar controls keep transparent fills and borders. The profile Save control with `aria-disabled="true"` kept its muted fill and input border while focused.                                               |

## Automated coverage

- `scripts/interaction-states.test.mjs`: six CSS contract tests for the
  single-outline rule, primitive border resets, invalid-field border, inset
  navigation outline, disabled/ghost treatments, and bounded touch toolbar and
  panel targets.
- `WorkspaceSidebar.test.tsx` and `MobileNavMenu.test.tsx` assert the
  `app-nav-link` hook on the stacked navigation and profile rows.
- Targeted component run: 48 tests across WorkspaceSidebar, MobileNavMenu,
  Settings, login, and AuthoringSideMenu passed.
- `pnpm test:tooling`: 23 tests passed.
- `pnpm check:artifacts`, `pnpm lint`, and `pnpm exec tsc --noEmit` passed.
- The full `pnpm test:component` suite passed 1216 of 1216 tests across 119
  files at the interaction-state checkpoint. The touch editor run below records
  an earlier 1239 of 1239 tests across 123 files. The final automated
  verification below records the latest run.

## Touch editor toolbar and panels

The touch layout now replaces the floating block handle and selection toolbar
with a fixed bottom writing toolbar and shared panels. The full browser
measurements and interaction results are in
[density evidence](DENSITY_EVIDENCE.md#touch-writing-toolbar-2026-11-09).
Summary:

- The toolbar exposes Insert block, Format text, Block actions, Colors and a
  keyboard-dismiss control as 44px targets. Hardware keyboard tab order reaches
  the controls and a keyboard-opened panel moves focus into its first control.
- Insertion is a searchable grouped list covering the schema's blocks. The
  actions panel reuses it with Back and Close navigation. `/` remains available
  through BlockNote's native menu, with desktop shortcut badges hidden on touch.
- Actions keep repeated Move up and Move down presses working while the panel
  stays open, and show disabled boundaries. Delete and Close return focus to the
  editor.
- Formatting and colour changes preserve the selected text across panel
  navigation. Text and background colours have labelled 44px swatches, a visible
  current choice, a Default reset and `aria-pressed`. Colour feedback follows
  the most recently applied swatch at a collapsed cursor, where stored marks are
  not reported by `getActiveStyles()`, and clears when the selection moves.
- Panel bodies scroll internally and are capped at 65% of the visual viewport
  (480px maximum); the 390 x 500 short-viewport check kept the panel above the
  toolbar. Toolbar and panel position transitions are disabled under
  `prefers-reduced-motion`.

Automated coverage added 14 `MobileEditorToolbar` tests and 2
`PostBodyEditor` touch-layout tests. Page-entry coverage added 3
`PageEntry` tests, 1 `SiteShell` navigation-boundary test, 1
`WorkspaceLayout` wrapper test, and 4 CSS/source contract tests in
`scripts/interaction-states.test.mjs`. The full `pnpm test:component` suite
passed 125 files and 1246 tests at the earlier motion implementation checkpoint,
before the BlockNote upgrade and subsequent review fixes, after earlier
1236-test runs also passed. One earlier run under load reported two failures;
that run was not reproducible and the suite has remained green since, but it
should still be watched in CI. `pnpm test:tooling` (27 tests), `pnpm test:ci`
(58 files, 915 tests), `pnpm lint`, `pnpm exec tsc --noEmit`,
`pnpm check:artifacts`, `pnpm format:check` and `pnpm build` passed at that
checkpoint. A pre-existing union-type error in the `MobileEditorToolbar` test was
narrowed with an `in` check so the required typecheck could pass; the test
behaviour is unchanged.

## Page-entry motion and reduced motion

Tested on 2026-11-09 on `feat/visual-interaction-states` at
`f3269ffb95bd3565fb9ec6cea03f87537f45cc77` with the working-tree changes
applied. Chromium 1.63 through Playwright at 1280x900 in light and dark, plus
`prefers-reduced-motion: reduce`. The local Next.js development server was
restarted after the stylesheet change so the checked CSS was not served from
the earlier cache.

Implementation at that checkpoint (superseded by the revised motion below):

- `components/web/PageEntry.tsx` wraps main content in `SiteShell`,
  `WorkspaceLayout`, and the auth layout. It keys its wrapper with
  `usePathname()`, so a path change remounts one entrance; search or hash
  updates, editor focus, and panel changes keep the wrapper mounted. The
  Navbar, workspace sidebar, footer, and auth Back link stay outside it.
- `.page-entry` fades opacity from 0 to 1 over 180ms ease-out without retaining
  an animation fill after it ends.
  It changes no transform or position and does not block pointer events. The
  reduced-motion media query sets `animation: none`.
- The existing Home Hero, Features, and Stats entrances keep their 700ms
  fade/slide treatment but now use `motion-safe:animate-in`; reduced motion
  removes them.

Browser results:

| Check                            | Result                                                                                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home, Blog, Login, Sign up, 1280 | One `[data-page-entry]` inside `<main>`, with navigation outside it where present. Computed animation was `page-entry-fade` at 180ms ease-out, fill `both`; opacity was 0 while running and 1 after. |
| Home entrance, light and dark    | The Hero heading still ran the existing 700ms `enter` animation alongside the 180ms page fade.                                                                                                       |
| Home to Blog                     | The page-entry element was replaced and faded in at 180ms. Marketing Home and reader routes use separate route-group layouts, so the Navbar remounted; it was never inside the entrance wrapper.     |
| Blog to `?q=echo`                | The entrance wrapper and Navbar were retained and the fade did not replay; the filtered results updated in place.                                                                                    |
| Login to Sign up                 | The auth layout Back link was retained, the entrance wrapper was replaced, and the new page faded once.                                                                                              |
| Reduced motion, light            | Page-entry computed `animation-name` was `none` with no running animations and opacity 1 immediately. The Hero and section entrances also had no animation.                                          |
| Pointer access during the fade   | Clicking Blog while the wrapper was still at opacity 0 navigated normally. The wrapper kept `pointer-events: auto` and was not inert or hidden.                                                      |

The authenticated workspace browser pass was not available in this session.
Structural coverage is in `app/(workspace)/layout.test.tsx`: the workspace
entrance is a `flex flex-1 flex-col` wrapper inside `WorkspaceShell`, so the
existing page form and full-height layouts keep their flex behaviour. Because
the wrapper is keyed by pathname, workspace route changes fade once while
editor focus, keyboard, selection, and panel state changes do not replay it.
Repeated workspace navigation with PK remains to be observed in the browser.

## BlockNote upgrade verification (2026-11-10)

The current integration uses BlockNote 0.57; the inactive 0.53 patch has been
removed. Focused Vitest runs passed 13 contract/persistence tests and 67 editor
component tests, including simulated Android Enter and Shiki highlighting of
hydrated and replaced code blocks. A separate editor-schema round-trip test
passed for a prior `blocknote@1` envelope containing a multiline inline text
node, text and background colours, a nested list, an image reference, and a
code block. TypeScript checking also passed. These tests use jsdom or the edge
runtime; they do not establish physical-device keyboard behaviour or a fresh
browser regression pass after the upgrade. The earlier browser observations in
this document remain evidence for the revisions on which they were made.

## Remaining gaps

- PK checked the touch editor on an Android phone, as recorded below. The
  complete software-keyboard transition and native text-selection matrix,
  iOS behaviour, and screen-reader use remain unverified.
- No physical keyboard on a touch-capable device was available. Keyboard
  traversal and the keyboard-opened panel focus path are component-tested and
  emulated, not device-tested.
- Notification rows and the notification drawer were not loaded with fixture
  data for this revision. Their previous focus and state evidence remains in
  [notifications evidence](NOTIFICATIONS_EVIDENCE.md); this pass does not
  revalidate it.
- The desktop Topics disclosure was not part of the final computed matrix.
  Responsive Blog filter behavior and its focus return are covered by existing
  component tests.
- Page-entry motion is implemented and browser-checked in Chromium. The
  complete reduced-motion visual review remains unverified; PK approved
  proceeding with that gap. PK later approved the light and dark workspace
  motion. Physical-device editor behavior remains a recorded gap rather than
  a passing check.

### Integrated close-out

On 2026-11-12 the integrated pass loaded populated notification rows and the
drawer, checked the mobile Topics disclosure, and verified that normal-motion
Escape closed the mobile navigation and notification drawers and returned focus
to their triggers. See [visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md).
Device, screen-reader and reduced-motion gaps remain as recorded above.

### Review follow-up

A Chromium computed-style check on synthetic checkbox controls using the app stylesheet confirmed focused checked and unchecked borders match `--primary` and `--input` respectively in light and dark themes, with a solid focus outline. This does not replace a check of the actual tag selector. The active navigation marker still requires rendered verification in expanded, collapsed and mobile layouts.

### Authenticated follow-up, 2026-11-09

The existing port 3000 server and authenticated Chromium profile exposed the
actual `/create` tag selector. With keyboard focus on Technology, checked and
unchecked states each retained a solid 2px outline: light `rgb(166, 67, 24)`
and dark `rgb(240, 154, 101)`. Unchecked borders measured light
`rgb(122, 122, 122)` and dark `rgb(153, 153, 153)`; checked borders and fills
matched the respective outline colours. The checkbox was restored to unchecked
and the theme restored after measurement.

The running server rendered the active workspace link without the marker span
present in the current `MobileNavMenu.tsx`, in both expanded and collapsed
sidebar states. This indicates that its rendered markup does not match the
checked-out source; it cannot verify the current marker. The server belongs to
PK and was not restarted. Mobile marker and actual page-entry animation events
remain unverified in this follow-up. The editor contained existing unsaved
content, so this pass did not navigate away from it.

### Restarted-server follow-up

On the restarted port 3000 server, an authenticated Chromium session rendered
Dashboard with the current marker span and `aria-current="page"`. In light
mode its marker measured 4 × 28 CSS pixels in both expanded and collapsed
sidebar states, with `rgb(166, 67, 24)` fill. At 390 × 844, the open mobile
menu's active marker measured 4 × 32 CSS pixels. The dashboard page-entry
wrapper computed `page-entry-fade` with a 0.18s duration after initial load.
These measurements do not establish animation events or the remaining dark,
reduced-motion and route-transition matrix. Existing unsaved editor content
was not touched.

### Targeted follow-up, 2026-11-10

On the existing port 3000 server, an authenticated browser opened the actual
`/create` page with existing editor content. At 390 × 844 CSS pixels the
editor was present, document width did not overflow, and the page-entry style
computed to `page-entry-fade` at 0.18s. The browser had a fine pointer, so
this is a narrow-layout check, not touch-toolbar acceptance. No editor data
was changed. Dark marker, reduced-motion and route-transition events were not
retested in this follow-up.

Five targeted component files passed 25 tests; the interaction-state CSS
contract script passed 10 tests. `git diff --check` passed. These results do
not replace the full pre-PR checks or physical-device acceptance.

### Mobile line-break check

PK confirmed on a phone that the Insert panel's Line break action works as
expected. PK also reported that the mobile toolbar was functional without the
earlier issues and approved the Format menu layout. These reports do not close
the remaining physical-device editor checks.

### Create page flashing

PK reported that the previously observed page flashing on mobile is no longer
present during current phone use. The earlier emulated investigation did not
reliably reproduce the flash, so its cause and the change that resolved the
observed symptom are not established. Recheck if flashing returns or changes
are made to editor loading, focus, or page-entry motion.

### Earlier pre-build checks

On the working tree after the BlockNote 0.57 integration and before the
multi-block movement review fix, `pnpm check:artifacts`, `pnpm test:tooling` (27 tests),
`pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci` (915 tests in 58 files),
`pnpm test:component` (1,253 tests in 126 files), and `pnpm format:check`
passed. The production build and remaining physical-device and screen-reader
checks were not part of this run. Repeat affected checks if code changes.

### Android phone follow-up after upgrade

PK confirmed on their Android phone that Enter creates a new paragraph in
normal text and lists, and that repeated block moves work after the BlockNote
upgrade. The earlier line-break and toolbar feedback is recorded above. This
report does not substitute for the remaining selection, iOS, physical-keyboard,
and screen-reader checks.

### Post-review verification

After the multi-block movement review fix, `pnpm check:artifacts`,
`pnpm test:tooling` (27 tests), `pnpm lint`, `pnpm exec tsc --noEmit`,
`pnpm test:ci` (915 tests in 58 files), and `pnpm test:component` (1,255 tests
in 126 files) passed. `pnpm format:check` and `git diff --check` also passed.
With the Next.js development server stopped, `pnpm build` passed in the
working tree before the later page-motion change. These automated checks do not close the device, screen-reader,
or motion acceptance gaps recorded above.

### Revised page motion

After PK reported that the 180ms fade was not perceptible, page entries were
changed to a 450ms fade with a 0.5rem rise, inspired by the marketing page.
Create uses a stationary fade so its editor controls do not move; Marketing
retains its existing entrance. Reduced motion disables the page-entry effect.
After this change, `pnpm check:artifacts`, `pnpm test:tooling` (27 tests),
`pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci` (915 tests in 58 files),
and `pnpm test:component` (1,258 tests in 126 files) passed.
`pnpm format:check` and `git diff --check` passed. The production build later
passed as recorded below. PK confirmed the workspace motion passed visual review in light and dark
themes. The complete reduced-motion visual review remains unverified; PK
agreed to proceed with that gap recorded.

### Workspace loading placeholders

Following PK's comparison with Blog, the dashboard previews, drafts,
published posts, saved and liked collections, feed, notifications and analytics
use labelled loading placeholders shaped for their content. Dashboard preview
headings remain visible while loading. Placeholder pulse is disabled by reduced
motion. Authentication and action-specific loading remain separate. Nine
focused component files passed 152 tests, the full component suite passed
1,258 tests, and lint and typechecking passed. A subsequent adjustment to the
metric placeholder count was verified by the targeted analytics and preview
tests. These checks do not establish the visual result or timing on a physical
device. PK reported that the loading treatment seems okay after trying it.

### Device acceptance decision

PK chose to proceed without iOS, physical-keyboard-on-touch-device, and
screen-reader checks. Those checks were not performed and are not required for
this PR handoff. The Android checks reported above remain the device evidence.

### Final automated verification

After the workspace loading changes, artifact checks, tooling (27 tests), lint,
typechecking, CI tests (915 tests), component tests (1,258 tests), formatting,
and `git diff --check` passed. With the Next.js dev server stopped, the
production build passed.
