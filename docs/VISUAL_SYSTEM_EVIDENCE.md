# Integrated visual-system verification

This is the close-out pass for V1-21. It records the integrated browser checks
and the two small layout corrections made during verification. It is not
deployment acceptance or a physical-device claim. Previous area evidence remains
valid for the revisions and environments it identifies.

## Tested revision and environment

- Branch `docs/visual-system-verification`, starting at
  `f5386400b0abf7336765f2992a1f1c690174fff5`, with the page-shell corrections
  described below.
- Local Next.js development server and development Convex deployment.
- T3 Code preview browser (server Chromium), 1280 × 900 or 1280 × 812 and
  375 × 812 CSS pixels, light and dark themes. These are viewport sizes, not
  physical devices. The Playwright CLI extension attach could not find a Chrome
  extension in this environment, so this pass does not claim PK's Windows Chrome
  or physical-device coverage.
- Waited for authentication and lazy cover loading before treating a route as
  content-ready. Early loading shells were not counted as results.
- Existing Phone Preview fixture plus one disposable
  `visual-check-1794401883317@example.com` account (`/u/reso_tnenaxd9fc`,
  display name Visual Check) created through the real sign-up. A temporary
  published post with a local cover, heading, list, quote, inline image and
  TypeScript code block was published, inspected and deleted. The account
  remains because the app has no account-deletion flow. No other fixture
  content was changed.

## Browser results

### Public surfaces

- Home loaded at 1280 light/dark and 375 dark; hero, sections and footer
  rendered with no horizontal page overflow.
- Blog loaded at 1280 light and 375 light/dark with populated cards, search and
  Topics. The mobile Topics panel opened and Escape closed it and returned focus
  to its trigger.
- The author profile loaded at 1280 light after authentication resolved. The
  header, stats, showcase and lazy covers rendered.
- Login and sign-up rendered at 1280 light and 375 light. The form panel is flat
  below 640px and bordered above it; fields, social actions and the submit
  control stayed inside the viewport.
- Reader prose measured 700px at 1280 and 331px at 375. The temporary rich post
  was inspected at 1280 light/dark and 375 dark: heading levels, list, quote,
  inline image with caption, code block and closing paragraph all rendered. The
  code block measured 700 × 76px at 1280 and 331 × 76px at 375, with the muted
  fill, 1px border, 8px corners, no shadow and syntax colours. No horizontal
  page overflow appeared. The 375 light rich-reader combination was not
  separately captured; light code styling was checked at 1280.

### Workspace surfaces

- Dashboard and Analytics previously rendered without the workspace page shell:
  at 375 their headings and cards began at x=0, and at 1280 they began at the
  sidebar edge. Both now use the same `mx-auto w-full max-w-6xl` page shell and
  page-gutter/block roles as Feed, Drafts, Saved and Liked. The corrected
  Dashboard measured 1088px wide at 1280 and 331px at 375; Analytics matched.
  No horizontal page overflow appeared in the light or dark samples.
- Analytics at 1280 dark: the four metric cards are 260px wide. The fourth
  title, `New Followers (30 days)`, wraps to two lines in its 210px title box.
  The copy and card treatment are left unchanged; the wording and visual are
  deferred to PK's later pass.
- Feed at 1280 dark rendered populated rows and lazy covers. Saved at 1280 dark
  and 375 dark showed bordered desktop cards and flat divided mobile rows, with
  its bookmark control and no overflow. Liked at 1280 dark showed its time
  groups.
- Notifications at 1280 dark rendered rows and actions. The notification drawer
  was 768px wide at 1280; opening focused its close control, and Escape closed
  it and returned focus to the bell. The 375 dark drawer and mobile navigation
  drawer remained full available width.
- Settings at 1280 dark and 375 dark kept the account email inside its card and
  the Sign Out control inside the card. Profile editing at the same sizes kept
  the username/email rows and form fields inside the viewport.
- The published management row at 1280 dark showed its cover after lazy loading,
  tags and 36px Edit/Delete actions. The delete confirmation measured 512px
  wide with 12px corners, a full border and dialog shadow; Cancel held focus.
  Confirming removed the row and showed the deletion toast. The temporary post
  then no longer appeared on Blog.
- Drafts at 375 dark showed the saved draft row, its fallback thumbnail and 44px
  Resume/Delete actions without overflow.

### Review, Welcome and overlays

- Review opened from the rich draft at 1280 light and 375 light/dark. The cover
  kept its 16:9 ratio and 12px corners; the body stayed at the reader measure;
  the inline image, caption and code block rendered; the workspace sidebar was
  absent. The Review toolbar kept Edit, Preview and Publish visible at both
  widths, and no horizontal page overflow appeared. Publish was exercised only
  for the temporary post, which was then deleted.
- The Welcome dialog was inspected at 1280 light/dark and 375 light/dark. It
  measured 440 × 188px at 1280 and the full 363 × 188px at 375, with 12px
  corners, a 1px border, the dialog shadow and the 10% backdrop. The close
  control's element is 30 × 30px with a 44 × 44px effective hit area. The title,
  subtitle and wave art composed without clipping. It was dismissed once.
- The workspace account menu measured 290px wide with 10px corners and the menu
  shadow; the public account menu measured 224px wide with the same surface
  treatment. Escape closed each menu and returned focus to its trigger.
- The Topics panel at 375, the delete dialog and the success/deletion toasts
  used the documented menu/dialog/toast surfaces. The Topics trigger retained
  focus after Escape.

### Interaction states

- The primary `Write a Post` control moved from `rgb(166, 67, 24)` at rest to
  `rgb(143, 56, 18)` after its hover transition.
- Three tag checkboxes showed the checked icon and selected fill at 3/5.
- The unchanged profile Save control kept `aria-disabled="true"`, muted text,
  muted fill and its input border.
- Focus outlines were visible on Review's Edit control, menu items, the delete
  dialog's Cancel control and the notification drawer's close control.
- With normal motion enabled, Escape closed the mobile navigation drawer after
  its exit animation and returned focus to the Open navigation menu trigger.
  The earlier headless probe that left focus in the closing drawer did not
  reproduce in this browser. The notification drawer repeated the same result.

## Corrections made during verification

- Added the workspace page shell to `/dashboard` and `/dashboard/analytics`.
  Both routes now have the standard responsive gutter, page block inset and
  `max-w-6xl` measure. Regression tests assert the shell on each route.

## Command checks

Node 22.18.0 and pnpm 10.33.2 were used after the final code change:

- `pnpm check:artifacts`: pass.
- `pnpm test:tooling`: 27 tests pass.
- `pnpm lint`: pass.
- `pnpm exec tsc --noEmit`: pass.
- `pnpm test:ci`: 59 files, 917 tests pass.
- `pnpm test:component`: 130 files, 1,296 tests pass.
- `pnpm build`: pass in a clean copy of the working tree. The copy was used
  because the running development server held `.next`; the first copy attempt
  failed because Turbopack rejects a `node_modules` symlink outside its root, so
  `node_modules` was copied instead. The final build compiled successfully and
  generated 22 static pages.
- `pnpm format:check`: pass.
- `git diff --check`: pass.

## Remaining gaps

- This pass used server Chromium through T3 Code, not PK's Windows Chrome. The
  touch, physical-device, screen-reader, non-Chromium and reduced-motion gaps
  recorded in the area evidence remain as recorded.
- The rich reader was sampled at 375 dark and 1280 light/dark; 375 light was not
  separately captured. The other page samples are not a complete page × theme ×
  width Cartesian product; earlier area evidence remains the record for
  combinations this pass did not repeat.
- Dashboard still renders its legacy previews. The page shell corrects its
  layout only; the V1-28 redesign remains deferred.
- The Analytics `New Followers (30 days)` metric title wraps to two lines in
  the 1280px four-card row. PK will handle the wording and visual in a later
  pass; this branch does not change the copy.
- The known lazy-cover and auth-resolution waits still require waiting for
  content-ready state before judging a surface.

## Retest triggers

Recheck affected rows after changes to the workspace page shell, page-gutter or
page-block roles, the Dashboard/Analytics grid, the Analytics metric title, lazy
cover loading, authentication resolution, Review composition, Welcome geometry,
menu/dialog surfaces or interaction-state CSS.
