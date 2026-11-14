# Surface-system verification

Surface rules and values belong in
[Architecture](ARCHITECTURE.md#surface-system). This document records checks of
their application; it does not assert merge or deployment.

Comment-surface note (2026-11-14): the article and focused comment surfaces were
redesigned after this tested revision. The comment measurements below describe
the earlier card/flat-row split; current comment evidence is in
[comment conversation verification](COMMENT_CONVERSATIONS_EVIDENCE.md).

## Tested revision

- Date: 2026-11-06.
- Checkout: `feat/visual-surfaces`, based on
  `3a0da26683035596e158f1b0e48abff5ada2a97b`, with surface changes applied.
- Browser matrix implementation diff SHA-256 (`git diff --binary -- app components`):
  `9cc9a9f29f6b02641d8851c95de1af37409ca126a2ec4d03191f5d3491aba66d`.
  The base SHA alone does not identify the changes.

PK subsequently completed a visual pass and identified missing Saved/Liked
card edges, Feed card clipping, and ghost-button treatments. This revision
also includes the requested create-post action label and style changes. PK
confirmed that the reported clipping is fixed. PK explicitly
approved borderless dark ghost buttons and transparent disabled ghost buttons
in both themes; other interaction redesign remains deferred.

## Browser coverage

Chromium through the shared T3 browser, using existing signed-in fixture data
and a separate signed-out session. Resting measurements wait for finite CSS
transitions to finish. Initial near-breakpoint Feed samples caught intermediate
animated radii; those are measurement artifacts, not final results.

The matrix covers light/dark at 375px and 1280px. Existing surface transitions
are additionally checked at 639/640px and 767/768px where relevant:

- 88 settled page/width/theme samples passed surface-value and page-overflow
  checks. Floating UI, code/Review, recovery and interaction probes supplement
  those page samples.
- Feed's existing hover lift still measures -2px; keyboard focus retains its
  2px theme outline with a 2px offset. Existing palette, typography and control
  custom-property definitions compare unchanged against the base revision.

| Family                   | Checks                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Feed and Blog            | Loaded rows, flat mobile edges/dividers, wider borders and small corners, no resting elevation                                        |
| Author profile/catalogue | Featured/supporting cards, loaded covers, preserved composition                                                                       |
| Saved/Liked              | Separate thumbnail frames; flat mobile rows and wider cards                                                                           |
| My Posts/Drafts          | My Posts loaded mobile cards/wider divided rows; Drafts empty state and component coverage for draft rows                             |
| Settings/Analytics       | Panel borders/corners, chart, existing control typography and spacing                                                                 |
| Auth                     | Signed-out Login/sign-up; flat below 640px, bordered panel from 640px                                                                 |
| Article/comments         | Reader cover frame; single article comments panel, flat comments and dividers; existing anchors/composer                              |
| Navigation               | Opaque navbar/sidebar, expanded 312px and collapsed 54px sidebar; full-width mobile navigation                                        |
| Floating surfaces        | Actual account dropdown, normal/confirmation dialogs, Topics popup, country picker, BlockNote popover, notifications drawer and toast |
| Code and Review          | Actual live BlockNote code and Review snapshot in both themes/widths, including chosen local cover                                    |

Observed code blocks use muted fill, a thin theme border, 8px corners, no
shadow, the existing Propo face, soft wrapping at 375px and horizontal scrolling
at 1280px. Review's loaded cover remains 16:9 with 12px corners and no shadow.
The existing published sample posts contain no code blocks. A temporary local
route rendered the actual server-side `PostBody` and `HighlightedCode` in the
reader prose container, using a structured TypeScript code sample. At 375px
it wrapped without page overflow; at 1280px its 1341px content scrolled within
a 698px block. Both themes showed their respective syntax-token colours. The
route and sample were removed afterward; no published post was created.
Component tests also cover the server renderer and its plain-text fallback.

Actual dropdown/country-picker surfaces measure 10px corners and the menu
shadow in both themes. Confirmation dialogs measure 12px corners, full borders,
the dialog shadow, 10% black backdrop and 4px blur. The notifications drawer
uses the available full mobile width (363px at 375px with the existing stable
scrollbar gutter) and 768px at 1280px. Mobile navigation remains full available
width at both sizes and keeps square edges. No partial-width navigation redesign
is included.

The custom Topics popup also uses the menu role at its existing visible widths
(375px and 800px checked); it retains its existing desktop visibility rule.
Blog loading frames share the Blog card role without changing their content,
dimensions or loading behaviour. The conversation route retains its existing
12px comment cards while article comments measure square, transparent rows
with 16px padding and 70%-strength dividers.

The inverted tooltip retains 10px corners, zero border and no shadow in both
themes. Toasts measure 10px corners, full border and the menu shadow. Existing
status colours remain intact.

## Recovery and state preservation

- Forced a cover load failure in an author card through browser-local image
  request manipulation. The existing Cover unavailable/Retry surface appeared;
  Retry restored the original image. No stored cover was changed.
- Checked the defensive absent-cover surface with the exact `CoverImage`
  null-source markup inside the running Reader frame at both widths/themes;
  component tests verify that renderer output. The fallback measured muted
  fill and zero own border; the frame retained its approved border/corners.
  Restored the original image node afterward. No coverless post was created.
- Exercised live code/Review with a temporary local editor sample and selected
  local cover, without draft saving or publishing. Removed that cover, undid
  the editor content to its original paragraph, and restored the original
  recovery snapshot exactly.
- Checked a real toast by creating one private bookmark on an initially unsaved
  post, then removing that temporary bookmark. The original unsaved state was
  restored. Existing saved items were not removed/recreated.
- Restored the original sidebar preference after collapsed/expanded checks.
- The article-only comment rule leaves the separate conversation view's comment
  cards unchanged. Existing component suites cover focus destinations, likes,
  composer, notification navigation and recovery semantics.

Welcome/account-setup failure states retain their existing behaviour and use
the approved shared surface selectors. Their exceptional data conditions were
not forced in the signed-in session. No new account was created or existing
welcome dismissal reset just for visual checks. General colour/type accessibility
evidence remains in [Accessibility](ACCESSIBILITY.md#typography-system-2026-11-06);
this is a surface pass, not a new full typography or screen-reader audit.

## Automated checks

After the visual-pass fixes, the product diff SHA-256 was
`6efebe4ca3c3b96ccfdea0aea812454d009fdec669101c6f53e8ce83728981c5`.
On that fingerprint, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci`,
`pnpm test:component --maxWorkers=2` (118 files, 1207 tests), `pnpm build`,
`pnpm format:check`, and `pnpm check:artifacts` all passed.

The earlier checks below passed on the browser matrix fingerprint above:

| Command                              | Result                       |
| ------------------------------------ | ---------------------------- |
| `pnpm lint`                          | Exit 0                       |
| `pnpm exec tsc --noEmit`             | Exit 0                       |
| `pnpm test:ci`                       | 58 files, 914 tests passed   |
| `pnpm test:component --maxWorkers=2` | 118 files, 1207 tests passed |
| `pnpm build`                         | Exit 0                       |
| `pnpm format:check`                  | Exit 0                       |
| `pnpm check:artifacts`               | Exit 0                       |

The component suite also passed with a single worker during implementation;
the final run used two workers. No checks, tests or CI requirements were
disabled. Generated primitives, Convex code and the parent-owned tracker were
not edited. Subsequent documentation-only edits require formatting/link checks;
product changes invalidate the affected verification and fingerprint.

## PR review corrections

The initial PR check at `fb17aaf3d1af52fe6b4c41adf10cd195e2ab8527`
failed the tooling contrast tests: their theme reader selected only the first
`:root` block, which now contains surface tokens. The local verification above
did not include `pnpm test:tooling`. The reader now combines matching blocks in
source order, with a regression test for split definitions and overrides.
`AGENTS.md` and the PR checklist now require tooling tests before lint.

Codex also identified missing mobile Feed/Blog separators. The divided-list
rule now explicitly sets a 1px bottom border on non-last items below 768px;
its specificity overrides the mobile card's border reset.

For these corrections, all 17 tooling tests and 36 affected Feed/Blog component
tests passed. Targeted ESLint, formatting, diff and artifact checks passed.
The product correction relative to `fb17aaf` has diff SHA-256
`f7e458b63bd93bc6a9db286b979e1278b5149769d663771f7e5f730a89febb2d`
(`git diff --binary fb17aaf -- app components`). These corrections have not had
a new browser pass. Earlier full-suite results describe their recorded
fingerprint, rather than this correction.

## Retest triggers

The next CI run at `a2f1dc53c0ced1363ebae0ddf12a78b04d945a9a` passed
tooling checks but failed with a Vitest worker shutdown error after all 914
edge tests passed. Logs showed scheduled deletion jobs from profile tests
continuing into later tests and teardown. Those tests enabled fake timers
after scheduling real timers. The correction enables fake timers before test
mutations and drains jobs before restoring real timers. Publication tests in
`writeAttempts.test.ts` and `posts.test.ts` also now drain their scheduled work.
The corrected full edge suite passed all 914 tests without the scheduled-job
transaction errors or unhandled teardown errors. Typecheck, targeted ESLint
and formatting passed. Remote CI verification remains pending a push.

Recheck affected rows after surface-role CSS, generated primitive regeneration,
theme-token ownership, portal/overlay mounting, responsive card breakpoints,
media/fallback ownership, comment grouping or interaction-state changes.
Spacing and Density work must preserve these surface assignments and rerun
relevant geometry/overflow checks. Interaction-state work must revisit retained
hover lift/shadows, focus, selected, disabled and drag-over combinations.
