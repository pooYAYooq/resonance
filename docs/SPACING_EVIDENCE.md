# Spacing verification

## Current scope

Spacing work is in progress. This record does not claim full acceptance or
completion of V1-21. [Spacing](SPACING.md) owns values, usage and exceptions.

Baseline revision: `ee166163cc4df256ccc07b7d979d058ed64b771d`.
Current implementation is an uncommitted diff against that revision. Baseline
measurements are historical comparisons, not proof of the changed code.

## Baseline

The existing signed-in Chromium session was used for Blog, Feed, Settings,
profile editing, Create and a published reader. Computed samples at 375px and
1280px in both themes found no horizontal overflow. Private pages were sampled
again after waiting for authenticated content, rather than counting their
loading placeholders as final layouts. No content or account data was written.

## Current checks

Task 1 source diff fingerprint (SHA-256 of `git diff -- app components lib`):
`56ef556149361557448fec7700c151ef9355629afed4bc5e6a2b358b8db63151`.
These checks apply to the uncommitted source diff, not later implementation.

- SiteShell, SectionHeading and WorkspaceShell component checks: 3 files /
  12 tests passed. Merge-helper checks: 1 file / 4 tests passed.
- The merge regression first reproduced a real conflict:
  `cn("px-6", "px-panel")` retained both classes before role registration.
  After registration, numeric/semantic defaults, consumer overrides, responsive
  spacing and negative gutters resolve correctly. The earlier failure is
  historical and is resolved in this diff.
- `pnpm lint` and `pnpm exec tsc --noEmit` exited 0. `git diff --check` passed.
  A Tailwind compile probe confirmed semantic padding and negative gutter CSS.
- Blog, Feed, Settings, profile editing and reader computed samples passed
  horizontal-overflow checks at 375/1280 in light/dark. These are shell-spacing
  checks, not the final full-content visual acceptance matrix.
- All six changed workspace shells (Feed, Saved, Liked, Drafts, Published,
  Notifications) measured 24px vertical / 16px side padding at 375px and 48px
  vertical / 32px side padding at 1280px in both themes.
- Settings measured 32px section gaps, 48px block padding and its unchanged
  672px maximum. Profile editing's outer and inner major-group gaps measured
  32px. Reader prose measured 700px with the sampled paragraph steps at 20px.
  Create retained an 808px canvas and 54px editor gutters.
- Checks immediately around 640/768/1024px confirmed existing shell schedules:
  Blog changes side padding at md/lg; Feed changes at sm/lg. Blog's unchanged
  filter margins cancel the gutters exactly (16/24/32px), without overflow.

PK-selected GPT-6.1-Sol High independently reviewed Task 1: Pass, no actionable
findings. It reran all 16 targeted tests and checked CSS/merge behaviour. No
Task 1 finding was deferred, and no commits or remote actions were performed.

## Blog, card and author spacing checks

Task 2 source diff fingerprint (SHA-256 of `git diff -- app components lib`):
`c32b43de9f2be8257b1dbf3298288e1698d49aa44d255d906de0e6addd6df1af`.
This is the reviewed Task 2 diff and includes the already reviewed Task 1
source. GPT-6.1-Terra High returned Pass with no actionable findings; it
confirmed this fingerprint, the incremental diff, `git diff --check`, and the
evidence claims, but did not rerun tests or browser interactions.

- Affected component suite: 15 files / 159 tests passed, including Blog page,
  filter, rail and cards; author profile/showcase/catalogue/boundary; shared
  Feed/Author/Collection/Post cards and CommentCard. `pnpm lint` exited 0 and
  `git diff --check` passed.
- Loaded Blog latest, matching search, Design topic and no-match search,
  author profile/catalogue, Feed, Saved and Liked page samples at 375/1280 in
  both themes had no horizontal page overflow. The Blog modes and author pages
  were sampled after real results/empty content mounted. Feed/Saved/Liked
  samples include shell/loading states; they do not prove every populated
  collection state. Existing component coverage remains separate evidence.
- Blog card interiors measured 16px padding / 12px gaps. Featured author card
  interiors measured 16px on mobile and 24px on desktop. Author dimensions,
  typography, media and grid schedules remain unchanged in source.
- At 375/640/767px the Blog filter top was 64px under a 65px navbar; at
  768/1024/1280 it was 56px under a 57px navbar, retaining the deliberate 1px
  overlap. Cards switch to the existing 2:3 split at md, and the Topics rail
  appears at xl. At 844×390 the navbar scrolled away and the filter pinned to
  0px with 8px vertical padding. No horizontal overflow was measured.
- The mobile Topics popup opened with `aria-expanded=true`, visible topic
  links and no page overflow. Escape was exercised. An author-card image
  failure was triggered only in browser DOM state; the actual error/Retry
  surface appeared and Retry removed it without changing stored content.
- Result-anchor placement was checked in both themes at 375×800, 1280×800 and
  844×390. The results heading remained 24px below the sticky filter in all six
  samples, with no horizontal overflow. The landscape filter stayed at 0px.

At the Task 2 checkpoint, combined visual acceptance, remaining theme-specific
interaction checks and final matrix verification remained open. PK later
accepted the combined screens after the follow-ups; see the final acceptance
note below.

**Blog card-row follow-up (2026-11-07, PK request).** The desktop Blog card-row
gap is now 16px (was 24px); mobile stays 8px. Measured at 1280/375 in light and
dark: 16px/8px row gaps, 24px load-more gap, no horizontal overflow. This
reopens the Blog visual check; the reviewed Task 2 fingerprint above describes
the earlier 24px version, and the final Task 4 review covers the current branch.

## Dashboard and marketing spacing checks

Source diff fingerprint (SHA-256 of `git diff -- app components lib`):
`b85cef00e029da400f4350c5b56c7ce80f08b45db44e0cbedccbfbcfb5bb979b`.
This includes the already reviewed Task 1 and Task 2 source. The Dashboard and
marketing adoption was uncommitted at this checkpoint; it later passed Terra
High review.

- Headless Chromium against the signed-out local marketing page at 375x800 and
  1280x800 in light and dark measured 64px top and bottom insets for the Hero,
  Features, Recent Posts and Stats sections. The footer measured 8px link gaps
  and 32px column separation at 375px, 64px at 1280px; its 48/64px vertical
  insets remain. The shared marketing/dashboard post card measured 16px inset on
  its header, content and footer and a 16px bottom inset at both widths; its
  12px block gaps are source/CSS-confirmed, not separately measured. No sample
  had horizontal page overflow or console errors.
- Signed-in Dashboard measured at 1280 and 375 in light and dark across both
  state combinations. The existing account first showed empty drafts and three
  published cards; a disposable draft then produced the populated-drafts state
  and was deleted afterward. A disposable new account showed empty drafts and
  empty published. All samples measured 32px between preview groups, 16px
  header-to-content and published-grid gaps, 16px shared-card inset and 8px
  card-action gap; the populated-drafts samples kept 20px draft-row padding.
  No horizontal overflow appeared, including the 375px sample with the long
  published-card titles and Edit/View Post actions. Empty states measured 32px
  vertical padding and 12px internal gaps. The
  workspace shell renders no footer, so the legacy footer/CTA is not reachable
  on this route. The Welcome dialog opened for the new account and was closed
  before the empty-state sample; it is unchanged.
- The disposable draft was deleted and the dashboard returned to "No drafts
  yet". The disposable account `spacing-check-1793982395425@example.com` has no
  posts and remains because the application has no account-deletion flow; it is
  a retained disposable fixture in the dev deployment.
- The shared post card is used by marketing Recent Posts and Dashboard
  Published. Public profile and Blog use their separate card components and
  were not changed by this adoption.
- The compact site footer on `/blog` and a public post measured 24px top and
  bottom padding and 16/32px side insets at 375/1280 in light and dark, with no
  horizontal overflow or console errors. The legacy footer/CTA variant is
  component-tested but is not used by a current route, so no visual route exists
  for its loading state.
- RecentPostsSkeleton was rendered with JavaScript disabled at 375/1280; its
  section measured 64px top and bottom, cards used a 16px inset and 16px gap,
  and no horizontal overflow appeared. The dark class did not apply without
  JavaScript, but the measured spacing is theme-independent. The FooterCTA
  loading state has no current route; its component test passes.
- Affected component suite: 7 files / 40 tests passed. The full component suite
  also passed: 118 files / 1207 tests. `pnpm lint`, `pnpm exec tsc --noEmit`
  and `git diff --check` passed.

## Form, dialog and comment checks

Source diff fingerprint (SHA-256 of `git diff -- app components lib`):
`bcacc1f263849019ebc7a9726aa15917269e3434f0da5307bb7d234d3047dfdf`.
This includes the already reviewed Task 1 and Task 2 source, the Dashboard and
marketing adoption, the Blog card-row follow-up, the form/dialog/comment
changes and the notification-drawer first-row follow-up. The form/dialog/comment
work was uncommitted at this checkpoint; it later passed Terra High review.

- Auth login and sign-up measured at 375x800, 375x500 and 1280x800 in light and
  dark: 24px between fields, 8px label/control and control/first error, 8px
  input/error in the submitted-error state, and 12px between the social action
  buttons. No horizontal overflow or console errors.
- Profile editing measured at 375/1280 in light and dark: 24px between fields,
  8px label/control and control/first support, 4px between successive support
  nodes, 24px after the 20px reserved error region, 24px between social rows,
  8px between a social control row and its reserved error region, and 24px
  between social fields. The name error state measured 8px input/error with the
  reserve at 20px; the bio help-plus-error state measured 8px textarea/help,
  4px help/reserve and 24px reserve/next field; an invalid social URL measured
  8px control row/reserve. The username field measured 8px label/control and
  8px control/help, with 4px help/reserve. No horizontal overflow.
- The shared comment composer measured 24px before the submit action and 8px
  label/control. Comment rows kept their 16px row gap and the list kept its
  24px separation from the pagination/composer. Measured at 375/1280 in light
  and dark on a post with eight comments; no horizontal overflow.
- The selected-work dialog measured 24px content inset and a 16px row-gap
  between its content blocks at 1280 in both themes. Its header, footer and
  search Field each have one direct child, so their 8px/12px/8px row-gap values
  are computed CSS properties, not element-box separations. The sign-out alert
  dialog measured 24px inset, 16px content gap, 8px header gap and 12px footer
  gap at 375 and 1280 in both themes, with a 320px content width at 375 and no
  overflow.
- The focused comment view composer measured 24px before submit and 8px
  label/control at 375/1280 in both themes, with no overflow. The notification
  drawer measured 16px side and 24px bottom insets, a 16px header-to-first-row
  gap and 8px row gaps, with no overflow (768px at 1280, 363px at 375); the
  notifications page kept its existing toolbar/list and 8px row spacing. The delete-all dialog measured 24/16/8/12 at 375/1280. The workspace
  sidebar measured 312px expanded and 54px collapsed; the mobile navigation
  sheet measured 363px at 375. The country popover measured 400px, the
  selected-work dialog 324px at 375, the reader prose 700px with a 20px
  paragraph step, and the editor frame 808px with 54px editor gutters. No
  horizontal overflow appeared.
- Full component suite: 118 files / 1207 tests passed. `pnpm lint`,
  `pnpm exec tsc --noEmit` and `git diff --check` passed. The final required
  sequence also exited 0: `pnpm check:artifacts`, `pnpm test:tooling`,
  `pnpm test:ci` (58 files / 915 tests), `pnpm build` and `pnpm format:check`.
  The sequence was rerun after the notification-drawer follow-up with the same
  counts, and PK accepted the 16px drawer gap.
- The first Task 3 review found the selected-work list row gap had changed from
  8px to 12px; it was restored to 8px before the Pass. It also found the
  selected-work dialog row-gap evidence ambiguous; the wording now distinguishes
  computed CSS properties from element-box separations. PK-selected
  GPT-6.1-Terra High then returned Pass with no actionable findings. It
  confirmed the cumulative fingerprint and incremental patch but did not rerun
  the tests or browser checks. The notification-drawer first-row follow-up came
  after that review and is covered by the final Task 4 review.
- PK accepted the combined screens on 2026-11-07 after the Blog card-row and
  notification-drawer follow-ups. The final full-branch review by GPT-6.1-Terra
  High returned Pass with no actionable findings; it confirmed the source
  fingerprint and tracked diff but did not rerun the tests or browser checks.
- At this checkpoint, still open for the final matrix: the Welcome dialog's
  authored 44/38/10px composition was opened and closed without overflow but
  not measured; the username two-description and country help/error states are
  component-tested but not reachable in the current profile form; a browser
  sample with body headings, lists, media and code remained; the Review entry
  check and detailed account/topic menu inspection remained. Component tests
  cover the behaviour; these were visual acceptance gaps, not claimed passes.
- **Integrated close-out, 2026-11-12.** The Welcome composition, rich reader
  body with headings, lists, media and code, Review entry with a cover, and the
  account/topic menus were checked in
  [visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md). The username/country
  states remain component-only. The Analytics `New Followers (30 days)` metric
  title wraps in the 1280px four-card row; PK will handle that wording and
  visual in a later pass. The Dashboard and Analytics page shells were added
  during the close-out.

## Remaining acceptance

Task 1, Task 2, the Dashboard/marketing adoption and Task 3 passed independent
review. PK accepted the combined screens after the Blog card-row and
notification-drawer follow-ups, the full required suite passed, and the final
full-branch review returned Pass. The integrated close-out resolved the listed
browser gaps except the Analytics metric-title wrap, which PK deferred to a
later wording and visual pass. No untested state is a pass.

## Retest triggers

Changes to role values, Tailwind aliases, class merging, page gutters, component
spacing, the scoped `spacing-form` hooks, standard dialog spacing, the comment
composer/section, the notification drawer's header/list gap, global slot
selectors or breakpoints reopen the affected matrix.
Shared global rules require reader/editor/Review and generated-control checks.
Blog shell/filter changes reopen sticky seam, rail, anchor and landscape checks.
Row/control geometry changes require a density scope decision before acceptance.
