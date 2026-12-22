# Known limitations

## Portfolio guests

Guest posts, comments and profile edits are public until discard. Cleanup is
asynchronous and cannot prevent exposure before intervention. The guest upload allowance limits accepted content. Direct storage uploads
can transfer bytes before validation, and files never reported to the app
cannot be reconciled from a pending session alone. Local browser checks covered guest entry, saved covers, publishing,
sign-out messaging and active-session discard. Hosted verification and
an elapsed 24-hour cleanup check remain outstanding.
Server cleanup cannot erase browser-local recovery copies. Account scoping
prevents automatic restoration across accounts. Anyone with direct access to
the browser profile can still inspect local storage.
See [guest operations](ARCHITECTURE.md#portfolio-guest-access).

Current constraints and verification gaps, not a second backlog. Scope and
priorities belong in [ROADMAP.md](../ROADMAP.md). Remove or revise entries when
evidence resolves them. The previous detailed delivery history remains in
[the PR #103 revision](https://github.com/pooYAYooq/resonance/blob/d2d5fed/docs/status.md).

## Custom profile photos

A local Chromium fixture verified rotated and mirrored JPEG orientation,
transparent PNG and WebP input, keyboard movement, zoom, off-centre cropping
without upscaling and square WebP export. At 375 × 667 the dialog fit in both themes and
Escape restored focus. Cancelling during delayed encoding ignored the result.
Corrupt input and failed encoding surfaced errors.

An isolated development account verified authenticated upload, editing before
save, cancellation, saving, page reload, reopening a 1400 px source at 1.1×,
zooming back to 1×, saving again and removal. The development deployment ran
Sharp successfully. The fixture was removed.

The Edit Profile action menu was checked in Chromium in both themes. With a
12 px scrollbar gutter the sheet switched to a side menu between 579 and
580 px. The menu opened left at 800 px and right at 1280 px. Live resizing,
the 505 × 665 reference size, a 375 px mobile viewport, keyboard navigation,
Escape, Cancel, focus return, file selection and reopening the cropper were
checked. The switch depends on available space, including sidebar layout.

Firefox 162 verified upload, sign-out and sign-in, restored zoom and orientation,
Escape focus return and removal on the development deployment. Interrupting
the upload WebSocket before delivery preserved the local preview. After retry,
a signed-out reader saw a 512 × 512 crop on the public author page. During a
concurrent save in Firefox, Chromium retained its unconfirmed selection,
blocked saving after confirmation and offered reload. Repeat these checks
after changes to crop state, authentication, revision handling or focus.

Older crop-only photos require replacement to recover missing pixels. The
optimized source can have less detail than the original. Physical touch
devices, real screen readers and rendering across all secondary surfaces
such as comments and notifications still need browser verification.

## Accessibility and responsive behavior

- The branded 404 has not yet been visually verified in a browser across
  viewport sizes and themes.
- Comment conversations have automated and managed Chromium coverage, plus
  reported Android phone passes for navigation, reading, posting, notifications,
  and themes/keyboard behavior. A real screen reader is unavailable. PK deferred
  one-tap clipboard acceptance to the Vercel HTTPS deployment after testing on
  local HTTP. Phone editing and deletion with a reply passed. See
  [comment conversation evidence](COMMENT_CONVERSATIONS_EVIDENCE.md).
- The revised workspace page-entry motion passed PK's visual review in light
  and dark themes, but the complete reduced-motion visual review remains
  unverified. PK agreed to proceed with this gap recorded; see
  [interaction evidence](INTERACTION_STATES_EVIDENCE.md).
- The signed-in mobile drawer and sidebar toggle passed focused touch-emulated
  Chromium checks, but a full keyboard and theme matrix and physical-device
  acceptance remain unverified. Browser and component checks are recorded in
  [sidebar evidence](ACCESSIBILITY.md#sidebar-and-mobile-drawer-iterations-2026-10-28).
- [Accessibility evidence](ACCESSIBILITY.md) covers the agreed keyboard scope
  in Chrome. It is not WCAG conformance, real screen-reader acceptance, touch
  acceptance, or a final design sign-off. Firefox and Safari were not manually
  exercised. Retest after relevant behavior/layout changes.
- The current `/profile/edit` passed the both-theme Deep browser matrix in
  managed Windows Chrome. Query-echo timing and late account-switch errors have
  automated rather than browser fault-injection coverage; see `J6-ProfileEditor`
  in [Accessibility evidence](ACCESSIBILITY.md). Retest after relevant changes.
- Country-picker IME composition and Turkish-locale search/flag casing repairs have
  synthetic-event/component regressions, not fresh live-browser acceptance.
  Native IME behavior remains unverified; see the country review follow-up in
  [Accessibility evidence](ACCESSIBILITY.md).
- Feed and Blog pagination now use persistent polite status regions for
  loading, appended counts, and completion. They are component-tested but have
  not been verified with a real screen reader; the earlier advisory about a
  status region created with its initial text is addressed by mounting the
  region before its first update, not by a live screen-reader pass. The new
  loading statuses for Saved, Liked, drafts, published posts and notifications
  are likewise component-tested, not verified with a real screen reader.
- V1-23 closed with signed-out public/auth, signed-in reader, and workspace-shell
  matrices at 320/375 in Chromium, plus editor content at 320 and Review at
  both widths. Evidence is in
  [public mobile evidence](PUBLIC_MOBILE_EVIDENCE.md),
  [signed-in reader evidence](SIGNED_IN_MOBILE_EVIDENCE.md),
  [workspace mobile evidence](WORKSPACE_MOBILE_EVIDENCE.md), and
  [editor mobile evidence](EDITOR_MOBILE_EVIDENCE.md). Cover-file selection,
  save/publish states, software-keyboard transitions, physical devices,
  non-Chromium browsers, and real-screen readers remain unverified.
- Management pending/error/retry and empty-state deletion were component-tested
  rather than browser fault-injected. Draft pagination also had only automated
  coverage because there were insufficient drafts during its acceptance pass.
  Later keyboard matrices in `ACCESSIBILITY.md` supplement that original scope.
- Follow colours and light-theme contrast were addressed by the merged colour
  system in PR #130.

## Typography and code font

- Public typography surfaces were checked in Chromium at 375px and 1280px in
  both themes, including 200% text resizing and contrast. The later
  [surface pass](SURFACES_EVIDENCE.md) also checks signed-in dashboard,
  notification, and editor surfaces at normal text size. A comprehensive
  signed-in typography/text-resizing and contrast matrix remains the accepted
  verification gap; the surface pass does not replace it.
- Code blocks soft-wrap below 40rem and keep horizontal scrolling at 40rem and
  wider. The signed-in live editor and Review code surfaces were subsequently
  checked at 375px and 1280px in both themes during the
  [surface pass](SURFACES_EVIDENCE.md). That pass does not replace the broader
  typography/text-resizing acceptance above or claim a published code-post fixture.
- The Propo WOFF2 is 1.1 MB and loads only on pages that render code
  (`preload: false`); a first code view on a slow connection waits on the
  monospace fallback.
- Font provenance and the OFL license are in `app/fonts/README.md` and
  `app/fonts/OFL.txt`.

## Spacing

- The spacing matrix covers the listed surfaces at 375px and 1280px in both
  themes. The integrated pass checked the Welcome dialog visually, a rich
  reader with body headings, lists, media and code, Review with a cover, and
  the account/topic menus; see
  [visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md). The Welcome dialog's
  exact authored 44/38/10px internals were not re-measured. The username
  two-description and country help/error states remain component-tested but are
  not reachable in the current profile form. See
  [spacing evidence](SPACING_EVIDENCE.md).
- The Analytics `New Followers (30 days)` metric title wraps to two lines in
  the 1280px four-card row. PK will handle the wording and visual in a later
  pass; see [visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md).

## Saved and Liked collections

- Time-group counts reflect only the posts loaded so far. Loading another page
  extends the groups and updates the counts.
- Collapse state is session-scoped per signed-in user and collection. It
  survives route changes and reloads in the browser tab; new tabs and browser
  restarts reset it.
- Grouping uses the viewer's local time, captured when the page mounts. Crossing
  midnight without remounting can leave the previous day boundaries in place
  until the page reloads.
- Per-card saved/liked timestamps and collection search or filters are deferred.
  The group heading is the only visible time context.
- Phones intentionally hide author-selected tags; tags return at `sm` and above.
- Browser and keyboard acceptance were approved for the current presentation. The
  2026-10-31 primitive pass rechecked Saved and Liked cards from 320 through 1920
  in Chromium; physical touch, real screen-reader sessions, and non-Chromium
  browsers remain unverified; see
  [accessibility evidence](ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31).

## Authoring and recovery

- Pasted Table-of-Contents anchors (`#heading`) become plain text because the
  safe-link allowlist permits http, https, and mailto, and reader headings have
  no IDs. HTML drag-and-drop can still introduce shapes repaired by paste:
  BlockNote exposes no drop hook, so save-time validation handles that path.
- The installed side-handle menu has no separate "Turn into" surface. A
  custom drag-safe adapter replaces the menu that opened on mousedown.
- The touch writing toolbar and its panels were checked in touch-emulated
  Chromium and partially on PK's Android phone. The complete Android/iOS
  software-keyboard transition and native selection matrix, and screen-reader
  use, remain unverified; see
  [density evidence](DENSITY_EVIDENCE.md#touch-writing-toolbar-2026-11-09).
- The `/create` empty shell and unsaved content/Review pass at 320/375 in
  Chromium are recorded in [editor mobile evidence](EDITOR_MOBILE_EVIDENCE.md).
  Cover-file selection, save/publish, and software-keyboard transitions were
  not part of that pass; the touch-toolbar limits above still apply.
- An untouched new post can briefly count as dirty because the default empty
  paragraph differs from the empty-block baseline. Empty recovery snapshots
  are suppressed, but a blank target switch may show a transition notice.
- Always-available in-page Discard is deferred by decision 3A-021. Local
  recovery clears on save, revert, or empty content.
- Browsers without the Navigation API and uncancelable history traversals
  flush new/draft recovery synchronously instead of presenting a cancellable
  Back/Forward dialog. Published edits and selected cover Files can still be
  lost there. See [authoring architecture](ARCHITECTURE.md).
- Native beforeunload wording/appearance is browser-controlled. Crashes or
  forced shutdowns can lose work; unload performs no server save/upload. Some
  full-document browser-test navigations raised prompts outside the editor;
  the cause was not diagnosed in the accessibility evidence task.
- Cover removal alone still confirms lightly on app navigation: an
  effectively-empty draft cannot recover it. A validated target switch can
  clear recovery just before a page-level adoption rejection; the in-memory
  document is retained in that narrow race.
- A newly saved draft keeps `/create`; New Post points to the same URL and
  does nothing in that session. Use Start fresh to open another new post.

## Authentication and sessions

- The 30-day cap is declarative Better Auth configuration. There is no
  time-travel test that waits for expiry; verification is type checking plus the
  installed Better Auth refresh path. Recheck the exact expiry on a deployed
  backend before relying on it.
- Sessions created before the cap may expire on their old schedule, up to seven
  days from their last refresh. The next sign-in receives the 30-day cap.
- An expired session falls back to the normal signed-out state. There is no
  dedicated "session expired" message yet.
- The mobile auth layout and focus behavior were verified in Chromium at
  375x553 and 375x667. Physical iOS Safari and other mobile browsers remain
  unverified.

## Engineering and verification

- Repeated workspace navigation can show loading skeletons on each visit in the
  development server, as observed by PK. The frequency and duration in a
  production build, and whether caching or prefetching would help, have not
  been measured. Review later as performance polish; this is not a blocker for
  the interaction-states PR.
- No general stored-data migration process exists for this undeployed app.
  A large existing deployment would need a staged rollout before new indexed
  callers. The notification retention index was backfilled by Convex and
  verified queryable on development; it requires no document-field backfill.
  Pre-engagement notification rows from the earlier publication fan-out lack
  `type` and `dedupeKey`; clear or migrate them before pushing this schema to a
  deployment that still holds them. The development deployment was checked and
  has none. See
  [retention evidence](NOTIFICATIONS_EVIDENCE.md#notification-retention).
- Search-index pagination cannot be bounded by read budgets: the installed
  Convex 1.46 API still documents that `maximumRowsRead` and `maximumBytesRead`
  are not enforced for search queries, and the upstream backend reports no split
  cursor for a search query. Own-post title search therefore refuses an explicit
  end cursor instead of scanning the range. The `convex-test` emulator diverges
  (it enforces read budgets on search and can report a split cursor), so an
  emulator pass does not establish deployed behavior. Recheck against a
  deployed backend.
- Authenticated owner-scoped mutation tests are limited by the Better Auth
  fixture in `convex-test`; a passing test emits a known scheduled-cleanup
  warning. Preserve negative authorization coverage when changing these paths.
- Component runs can contend across workers. Use
  `pnpm test:component --maxWorkers=1` for reproducible local suite evidence.
- The component suite must run under Node 22 or 24 in this environment. Node
  26.13.1 leaves `window.localStorage` undefined in jsdom, failing unrelated
  storage and editor tests; Node 22.18.0 passes the full 1,362-test suite.
- The title's Enter-to-body behavior depends on a dynamically imported editor
  handle and is browser-verified rather than exercised by jsdom.

## Landing

- The Showcase is authored preview content, not live posts; the public Blog is
  the live reading path. It illustrates the Draft, Review, and Published
  surfaces rather than providing a working editor or reader.
- Browser verification used server Chromium at the recorded widths, not
  physical mobile devices. A real screen reader was not used. See
  [landing evidence](LANDING_EVIDENCE.md).

## Usernames

- The one-time welcome is dashboard-scoped. An undismissed account that never
  reaches the dashboard does not see it, and a returning undismissed account
  that lands elsewhere sees it on their next dashboard visit.
- Welcome dismissal persistence was verified across independent browser contexts
  and sessions, not two physical devices.
- The welcome popup's visual values are literal, ported from the approved study
  rather than global theme tokens. Retest after global theme changes.
- Username-address caching is unverified in production. The redirect status and
  `Cache-Control` header were measured only through a local production-mode
  server against the personal dev deployment; the app is undeployed, so CDN and
  production-cache behavior is unconfirmed. See
  [username address evidence](USERNAMES_ADDRESSES_EVIDENCE.md).
- The username editor's browser and accessibility evidence is partial. A
  real-browser pass covers the format-error association, the available and
  unavailable states with their icons, the new-claim confirmation (re-recorded
  after the review fixes), keyboard open/close, and 30-character and narrow
  layouts. The `already current` and `owned previous name` states and their copy,
  the cross-tab reload/conflict flow, a real screen-reader session, and the
  `ProfileIdentityForm` full-width Display name row remain component-test-only.
  The cooldown-expiry re-block behavior is component-test only because the
  maintainer's account has no active cooldown.
- Real-runtime simultaneous-claim behavior has a single deterministic check
  against the personal dev deployment (exactly one winner), recorded in
  [username evidence](USERNAMES_EVIDENCE.md). It is not a repeated or high-load
  stress test; the in-memory concurrent-claim tests remain the regression
  coverage.
- Account deletion removes the app profile row and permanently blocks the
  account's names (spec section 8). It does not cascade to relationships or
  content: follow rows, follower/following counts, and published posts that
  reference the deleted `userId` remain, and `follows.toggleFollow` throws
  `User not found.` for a target whose profile row is gone. That cascade is
  explicitly separate scope (spec section 8), and account deletion is not
  reachable yet: Better Auth self-service deletion is disabled and there is no
  deletion UI.

## Author page and catalogue

- The author page's join-date display preference has no editor control: the
  approved editor layout superseded the date-preference UI, so `relative` is
  reachable only for records that still store it while the canvas renders both
  `calendar` and `relative` formats. Component tests cover the formatting
  thresholds, not a browser-edited preference.
- The catalogue's query-error boundary and its Retry are component-tested only.
  A live Convex subscription failure cannot be injected with the browser
  tooling, so the browser pass exercised the card-image recovery instead;
  `J6-ProfileEditor` used the same automated-only pattern for query-echo timing.
  See [accessibility evidence](ACCESSIBILITY.md).
- The author gallery browser pass used one- and three-post fixtures. The
  two-post and 6/9 reveal states are component-tested, not browser-verified; see
  [accessibility evidence](ACCESSIBILITY.md#author-gallery-cards-2026-10-29).
- A single-post author at tablet width renders one tile in a two-column grid,
  leaving the second column empty. This follows the no-lead-below-`lg` rule and
  was not changed by the approved card pass.
- Dashboard reply shortcuts consider the most recent notification page only.
  Earlier unread replies are accessible through Notifications.
- Public published content has no moderation, reporting, or publication policy.
  v1.0 is a portfolio milestone, not a public launch; moderation is the first
  post-v1.0 priority.
- The dev deployment carries two disposable fixture accounts,
  `notification.author@example.com` (`/u/reso_z2sss43gck`) and
  `notification.viewer@example.com` (`/u/reso_nfgngix5xn`): no published posts,
  no selections, and the viewer follows the author. Account deletion is not
  reachable, so they remain as recorded disposable fixtures; see
  [notifications verification](NOTIFICATIONS_EVIDENCE.md). The earlier
  `acceptanceauthor`/`acceptanceviewer` fixtures no longer exist on this
  deployment. The integrated visual pass added
  `visual-check-1794401883317@example.com` (`/u/reso_tnenaxd9fc`, display name
  Visual Check); its welcome was dismissed and its temporary post was deleted,
  so it has no remaining posts or selections. It remains as a recorded
  disposable fixture because account deletion is not reachable; see
  [visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md).

### Shared public layout verification gaps

The shared public layout and workspace account-page move are verified in this
revision; results and checks are recorded in
[shared layout evidence](SHARED_LAYOUT_EVIDENCE.md). Browser pagination, a
notification for the currently displayed conversation, and an intentionally
focused outside control during dismissal remain unverified; those cases are
component-tested. Broader menu dismissal across viewports and themes, browser
auth resolving, and physical devices remain open checks.
