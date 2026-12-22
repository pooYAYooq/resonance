# Resonance Roadmap

The source of truth for scope, remaining work, estimates, dependencies, and
completion in this revision. Product requirements live in
[PHASE_3A.md](docs/PHASE_3A.md) and [decisions](docs/PHASE_3A_DECISIONS.md).
[FEATURES.md](FEATURES.md) describes capabilities; [status](docs/status.md)
holds the resume point. GitHub owns PR review and merge state.

## v1.0 definition of done

Resonance v1.0 requires Phase 3A complete (decision 3A-024):

- Every v1.0 item below is Done.
- The release revision passes lint, edge tests, component tests, build/typecheck,
  formatting, and diff checks.
- Browser acceptance is recorded for the full journey.
- Dashboard Overview (V1-28) and Landing (V1-29) are complete before release
  readiness.
- Release readiness items V1-24 to V1-27 are complete.

Phase 3 Platform and post-1.0 items stay outside v1.0. Paste hardening (V1-05)
is the explicit v1.0 exception. Design-session deferrals retain their v1.0
membership until an approved decision changes it. Resonance v1.0 is a
portfolio-ready milestone, not a public launch; public-content moderation and
reporting are post-v1.0.

## v1.0 delivery scope

29 tracked items. Status values: Todo, In progress, Done, Pending spec, and
Pending design session. Done means agreed scope implemented and verified in
this revision, with accepted limitations recorded. It does not mean merged,
deployed, or released. Estimates (S, M, L) are rough sizes, not commitments.

### Delivery order

IDs identify scope, not execution. This sequence includes completed
prerequisites and the remaining v1.0 work:

| Order | Work                             | Gate                                                   |
| ----- | -------------------------------- | ------------------------------------------------------ |
| 1     | V1-21 visual system              | V1-20 complete                                         |
| 2     | V1-22 page-state language        | V1-21                                                  |
| 3     | V1-23 responsive polish          | V1-21 and V1-22                                        |
| 4     | V1-28 Dashboard Overview         | V1-23 and an approved design session                   |
| 5     | V1-29 Landing page               | V1-23 and an approved design session with mock visuals |
| 6     | V1-24 to V1-27 release readiness | V1-28 and V1-29                                        |

Historical verification details for completed work are preserved in
[the PR #103 roadmap revision](https://github.com/pooYAYooq/resonance/blob/d2d5fed/ROADMAP.md).
Its old review-state narratives are historical, not current status. Current
[accessibility evidence](docs/ACCESSIBILITY.md) and
[known limitations](docs/KNOWN_LIMITATIONS.md) take precedence for those topics.

### Authoring polish

Source: Track 1 audit in `docs/status.md` at `46d26a3`; requirements in
`docs/PHASE_3A.md` 3A.3.

| ID    | Item                                                        | Status | Estimate |
| ----- | ----------------------------------------------------------- | ------ | -------- |
| V1-01 | Editor title sizing                                         | Done   | S        |
| V1-02 | Published-edit code highlighting                            | Done   | M        |
| V1-03 | Editor and Review width and spacing consistency             | Done   | M        |
| V1-04 | Tag checkbox grid styling                                   | Done   | S        |
| V1-05 | Paste hardening for rejected pasted content                 | Done   | S        |
| V1-06 | Track 1 closure documentation and author browser acceptance | Done   | S        |

Track 1 acceptance passed on `3b5102c` at 320/375/768/1280px in both themes.
The historical record above retains the journeys and outcomes; later
accessibility checks and responsive limitations have their own linked records.

### Reader and design system

Source: Track 1 audit, coordinated with 3A.4 and 3A.5.

| ID    | Item                             | Status | Estimate |
| ----- | -------------------------------- | ------ | -------- |
| V1-07 | Reader width on wide screens     | Done   | S        |
| V1-08 | Author identity on the post page | Done   | M        |
| V1-09 | Engagement control emphasis      | Done   | S        |
| V1-10 | Reader link distinctness         | Done   | S        |
| V1-11 | Dark-mode contrast and focus     | Done   | M        |
| V1-12 | H3 and Divider content check     | Done   | S        |

Follow colours and light-theme contrast were addressed by the merged colour
system in PR #130. Later engagement acceptance is recorded in
[accessibility Journey 2](docs/ACCESSIBILITY.md#journey-2-engage). The H3/divider check found
an empty authored paragraph, not a missing block or stylesheet defect.

### Management and navigation

Source: Track 4 in `FEATURES.md` at `46d26a3`, 3A.3 requirements, and decision
3A-014. Includes the approved dense management-row requirement.

| ID    | Item                                                              | Status | Estimate |
| ----- | ----------------------------------------------------------------- | ------ | -------- |
| V1-13 | Published management rows and deletion UI with clear confirmation | Done   | M        |
| V1-14 | Draft management rows and deletion confirmation check             | Done   | S        |
| V1-15 | Unsaved-exit guards beyond target switches                        | Done   | M        |
| V1-16 | Accessibility evidence pass                                       | Done   | M        |

- Management rows and deletion: [PR #92](https://github.com/pooYAYooq/resonance/pull/92),
  [diagnostics #93](https://github.com/pooYAYooq/resonance/pull/93), and
  [drafts #94](https://github.com/pooYAYooq/resonance/pull/94). Narrow metadata
  intentionally ellipsizes. Search, filters, sorting, layout switching,
  sharing, and batch deletion remain deferred. Browser fault-injection and
  draft-pagination gaps are recorded in [known limitations](docs/KNOWN_LIMITATIONS.md).
- Exit guards and pending published updates: [PR #101](https://github.com/pooYAYooq/resonance/pull/101).
  Scope includes app links, history, target switches, sign-out, native unload,
  Start fresh, and Cancel update. Older-browser recovery limits remain in
  [known limitations](docs/KNOWN_LIMITATIONS.md); behavior is in
  [authoring architecture](docs/ARCHITECTURE.md).
- Accessibility: [PR #103](https://github.com/pooYAYooq/resonance/pull/103) and
  [executed evidence](docs/ACCESSIBILITY.md). Agreed keyboard/focus/name and
  mobile-navigation scope is complete. Touch and real screen-reader acceptance
  are not claimed; the loading-announcement advisory is explicitly deferred.
  Owner handoffs: V1-18 for notification empty-state recovery (delivered; see
  the V1-18 row), V1-21/V1-23 for
  visual/responsive polish, V1-24 for release consolidation. These checks do
  not finalize unfinished page designs.

### Profiles and engagement

Source: `docs/PHASE_3A.md` 3A.4, delivery slice map slice 4.

| ID    | Item                                             | Status | Estimate |
| ----- | ------------------------------------------------ | ------ | -------- |
| V1-17 | Stronger public profile identity and author work | Done   | M        |
| V1-18 | Compact, actionable Notifications                | Done   | M        |
| V1-19 | Saved and Liked collection presentation          | Done   | S        |
| V1-20 | Context-specific post-card variants              | Done   | M        |

Saved and Liked are separate dashboard collection pages. Cards use a 3:2 cover
and tags under the cover at tablet/desktop widths; phones use flat rows without
tags. Results are grouped into collapsible Today, Yesterday, Previous 7 days,
Previous 30 days, and Earlier sections, with a page-specific bookmark or heart
action and no per-card saved/liked timestamp. Collapse state is session-scoped
per signed-in user and collection, and group counts reflect loaded posts.
Collection search, filters, and exact timestamps remain deferred. See
[accessibility evidence](docs/ACCESSIBILITY.md#saved-and-liked-time-group-presentation-2026-10-27).

The approved public author page and its paged post catalogue are implemented and
browser-verified on `feat/public-author-showcase`, recorded in
[author page verification](docs/AUTHOR_PROFILE_VERIFICATION.md). The identity
constraints, bounded identity and selected-work APIs, `/profile/edit` editor,
username ownership, username addresses, and automatic signup assignment
delivered earlier keep their own records in
[username evidence](docs/USERNAMES_EVIDENCE.md),
[username address evidence](docs/USERNAMES_ADDRESSES_EVIDENCE.md),
[username signup evidence](docs/USERNAMES_SIGNUP_EVIDENCE.md), and the
`J6-ProfileEditor` rows in [accessibility evidence](docs/ACCESSIBILITY.md). The
remaining username-editor states, the real screen-reader session, the
real-runtime stress matrix, and the deletion-cascade limitation stay visible in
[known limitations](docs/KNOWN_LIMITATIONS.md). V1-20 is complete. The author
selected-work gallery and the shared cover frame are implemented and
browser-verified, and the profile and catalogue cards are approved. The feed and
Blog rows use uniform horizontal cards with full author metadata, no excerpt,
full-height covers at the horizontal breakpoint, hybrid feed pagination, manual
Blog pagination, and the Blog surface name. The Blog search and Topics controls
stay sticky, the mobile hero is compact, and short landscape viewports use a
static navbar with a pinned compact filter. Desktop presentation is confirmed by
the maintainer and the public Blog width/theme matrix at 320/375/768/1024/1280 is
recorded in [accessibility evidence](docs/ACCESSIBILITY.md#feed-and-blog-cards-2026-10-30),
as is the signed-in feed matrix. Saved and Liked now compose the shared cover,
author-line, and tag primitives without behavior changes; the card matrix from
320 to 1920 is recorded in
[accessibility evidence](docs/ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31).
Landing moved to V1-29; the Dashboard Overview moved to V1-28 and is not part of
V1-20. See
[decision 3A-038](docs/PHASE_3A_DECISIONS.md#final-surfaces-and-portfolio-milestone-2026-10-31).

The compact-notification baseline was integrated as PR #117; its dated
results remain in [notifications verification](docs/NOTIFICATIONS_EVIDENCE.md#earlier-compact-notification-verification).
The current revision extends that baseline with transactional engagement
events, a page-preserving drawer, responsive actionable rows, saved expansion,
focused comment destinations, scoped deletion, and
[notification retention](FEATURES.md#notification-retention). The approved
scope amendment is recorded in
[the decision log](docs/PHASE_3A_DECISIONS.md#engagement-notification-amendment-2026-10-26).
Maintainer-reported physical-phone acceptance closed the original three gaps at
`aadb9c1`. The review follow-up's targeted phone deletion/Undo retest passed at
merged main `96e200e`; automated and browser-fixture results are in
[current verification](docs/NOTIFICATIONS_EVIDENCE.md#current-revision-summary).

### Visual system and responsive polish

Source: `docs/PHASE_3A.md` 3A.5.

| ID    | Item                                                 | Status | Estimate |
| ----- | ---------------------------------------------------- | ------ | -------- |
| V1-21 | Typography, color, surface, spacing, density systems | Done   | L        |
| V1-22 | Shared page-state language                           | Done   | M        |
| V1-23 | Responsive and interaction polish                    | Done   | M        |

- Colour PR #130 is merged. Typography and the
  [surface system](docs/ARCHITECTURE.md#surface-system) are implemented in this
  revision, with [verification evidence](docs/SURFACES_EVIDENCE.md). Spacing is
  implemented in this revision: named roles across page shells, Blog and
  content cards, author pages, marketing, Dashboard, forms, standard dialogs
  and comments, preserving reader/editor rhythm and row density; see
  [Spacing](docs/SPACING.md) and [spacing evidence](docs/SPACING_EVIDENCE.md).
  [Density](docs/DENSITY.md) is implemented and verified in merged
  [PR #135](https://github.com/pooYAYooq/resonance/pull/135). Interaction
  states are implemented with accepted gaps in
  [interaction evidence](docs/INTERACTION_STATES_EVIDENCE.md). Component
  consolidation is implemented in this revision with usage rules and
  verification in [Components](docs/COMPONENTS.md). Final integrated
  verification is recorded in
  [visual-system evidence](docs/VISUAL_SYSTEM_EVIDENCE.md); the Dashboard and
  Analytics page shells were corrected during that pass. V1-21 is complete in this revision; the verification was merged in
  [PR #140](https://github.com/pooYAYooq/resonance/pull/140).
- The Analytics `New Followers (30 days)` metric title wraps in the 1280px
  four-card row. PK will handle the wording and visual in a later pass; the
  verification branch leaves the copy unchanged.
- V1-21 includes Follow/Following colors and the light-theme observations
  from V1-11: primary button text at 3.12:1 and focus border at 2.96:1.
- V1-22 page-state guidance and verification are recorded in
  [page-state guidance](docs/PAGE_STATES.md). Malformed editor-target recovery is
  already implemented in [PR #99](https://github.com/pooYAYooq/resonance/pull/99).
- V1-23 is complete in this revision. Signed-out public/auth, signed-in reader,
  and workspace-shell matrices at 320/375 in Chromium, plus editor content at
  320 and Review at both widths, are recorded in
  [public mobile evidence](docs/PUBLIC_MOBILE_EVIDENCE.md),
  [signed-in reader evidence](docs/SIGNED_IN_MOBILE_EVIDENCE.md),
  [workspace mobile evidence](docs/WORKSPACE_MOBILE_EVIDENCE.md), and
  [editor mobile evidence](docs/EDITOR_MOBILE_EVIDENCE.md). The workspace pass
  fixed published-row tag clipping. PK accepted closing V1-23 with these gaps
  recorded: cover-file selection, save/publish states, software-keyboard
  transitions, physical devices, non-Chromium browsers, and real-screen readers;
  see [known limitations](docs/KNOWN_LIMITATIONS.md).
  The shared public layout is implemented.
  Shared responsive navigation and reader/Review parity are implemented in
  [PR #96](https://github.com/pooYAYooq/resonance/pull/96) and
  [#97](https://github.com/pooYAYooq/resonance/pull/97), with the accessible
  drawer-heading refinement recorded in the historical evidence. Keeping
  Dashboard in the drawer/sidebar does not approve its Overview redesign.

### Final surfaces

Source: decision 3A-038. Both are final v1.0 design slices; they run after
V1-21/V1-23 and before release readiness.

| ID    | Item                                       | Status | Estimate |
| ----- | ------------------------------------------ | ------ | -------- |
| V1-28 | Dashboard Overview purpose and composition | Done   | M        |
| V1-29 | Landing page content and presentation      | Done   | M        |

- V1-28 delivers a shared signed-in home with manually curated articles and
  direct actions. The design retains the workspace navigation and separates any
  welcome tour from this slice. Verification and its limits are recorded in
  [Dashboard evidence](docs/DASHBOARD_EVIDENCE.md).
- V1-29 delivers a static landing with a hero, a selectable
  draft-to-published showcase, four product capabilities, and a closing CTA.
  The showcase uses authored preview content and the canonical Design and
  Culture tags; the public Blog remains the live reading path. Verification and
  its limits are recorded in [Landing evidence](docs/LANDING_EVIDENCE.md).
- V1-24 to V1-29 are complete in this revision.

### Release readiness

Source: Phase 3A.3 release tasks in `docs/status.md` at `46d26a3`. Runs after
V1-28 and V1-29.

| ID    | Item                            | Status | Estimate |
| ----- | ------------------------------- | ------ | -------- |
| V1-24 | FEATURES.md acceptance matrix   | Done   | S        |
| V1-25 | package.json release checks     | Done   | S        |
| V1-26 | Human review checklist          | Done   | S        |
| V1-27 | Release PR and worktree cleanup | Done   | S        |

V1-24 records each capability's acceptance state, evidence, and remaining gaps
in [the Features acceptance matrix](FEATURES.md#acceptance). V1-25 adds the
release metadata and supported Node range to `package.json`, makes
`pnpm typecheck` the canonical command, and keeps the effective build-script
allowlist in `pnpm-workspace.yaml`. V1-26 defines the release-critical human
pass in [release review](docs/RELEASE_REVIEW.md), with breadth delegated to the
evidence documents; its 2026-11-19 run passed all 23 `Verify` items with no new
gap accepted. V1-27 prepares the 1.0.0 release metadata and CHANGELOG entry and
the release PR, which records the full automated check sequence on the release
revision. The repository held no additional worktrees or unmerged task branches
for cleanup.

## Active post-1.0 work

- Portfolio guest access and [cleanup](docs/ARCHITECTURE.md#portfolio-guest-access) are implemented; hosted verification remains pending.

- Done. Reader and Review code block controls. See the
  [browser checks](docs/VISUAL_SYSTEM_EVIDENCE.md#reader-and-review-code-blocks).
- Branded 404 with links to the blog and home is implemented; visual browser
  verification remains open.
- In progress. Shared local image cropping and custom profile photos precede
  moderation. See [verification gaps](docs/KNOWN_LIMITATIONS.md#custom-profile-photos).
  Cover and inline image integrations remain separate.

## Post-1.0, not committed

Each item keeps its original condition or note.

### Phase 3 Platform

- Public-content moderation, reporting, and publication policy. Follows custom
  profile photos.
- Admin role and broader platform administration. Later, High.
- AI features. Later, High.
- Subscriptions and tipping. Later, High.
- Email digest. Later, Medium.

### Deferred Phase 1C

- 1.9 Trending and Popular. Revisit when ranking formula and time window are defined.
- 1.10 User Activity Feed. Revisit when profiles have enough activity and privacy rules exist.
- 1.11 Polish, reading time and share links. Revisit when distribution becomes a priority.

### Optional editor enhancements

Required keyboard, focus, and mobile accessibility stays in v1.0 through
V1-16 and V1-23. Optional enhancements:

- Richer slash-menu focus management and shortcut discoverability.
- Always-available in-page Discard. Deferred by decision 3A-021.

### Deferred boundaries

- Hot ranking formula and time window.
- Server autosave, unpublish, revision history, and detailed Create/Edit composition.
  Silent local recovery is implemented instead.
- New public identity fields.
- Follower/following directories, activity feeds, recommendation infrastructure,
  semantic/AI search, and broader analytics or notification infrastructure.

Comment conversations, targeted replies, author editing and deletion,
notifications, posting safeguards, and bounded links are implemented in this
revision. Managed Chromium and Android phone checks cover the conversation
surfaces; the HTTPS clipboard retest and real-screen-reader verification remain
open in [comment conversation evidence](docs/COMMENT_CONVERSATIONS_EVIDENCE.md).

### Unscheduled

Reader engagement follow-ups requested on 2026-10-03, outside V1-09 and committed v1.0 scope:

- Top-of-article comments link beside estimated reading time, coordinated with
  Phase 1C reading-time polish. No redundant shortcut directly above discussion.

Other uncommitted work:

- Static `/about` and a `/contact` form.
- Optional `EmptyState` rollout audit for comments and remaining search/pagination
  states. Profiles, Discover, feed, liked, saved, notifications, drafts, and
  published lists already use it. Separate from required V1-22 page-state work.
- SEO phase 2: JSON-LD, `sitemap.xml`, and `robots.ts`.
- Content-shaped skeletons for `/blog` and comments.

### Deferred product specs

- Cancel and save-draft options for new posts and published edits: existing
  exit-guard/pending-update behavior is covered by V1-15; further composition
  remains with the deferred Create/Edit design scope.
- Cover size limit decision.
- Author-controlled cover focal point across editor, Review, cards, and reader:
  16:9 cover surfaces and 3:2 cards per the 2026-09-30 decision.
- Wide-screen reader rail contents: content map first, related posts and more
  from the author later. The article reserves space from `xl`; contents await design.

## Design-session deferrals

These retain v1.0 membership until an approved design decision changes it:

- Exact supporting palette, compact footer, and final responsive treatments.
  V1-21/V1-23 establish the structure; a design session settles treatments.
  Published typography and content width were decided on 2026-09-30 and
  implemented in [PR #82](https://github.com/pooYAYooq/resonance/pull/82).

## Engineering follow-ups

- Durable Playwright connection guide: postponed until after the accessibility
  work; estimate M. Await maintainer scope before implementation.
- Sibling storage-cleanup guard in `convex/pendingUploads.ts`: investigate only
  after reproducing a trigger and a failing test. The post-deletion cleanup
  correction is in [PR #104](https://github.com/pooYAYooq/resonance/pull/104);
  it does not establish that this sibling path needs the same fix.

## How to update this file

Update affected rows and references in the same PR that changes implementation,
scope, or deferrals. Keep notes brief and preserve unique requirements and
evidence before shortening them. Do not copy this table into status or feature
docs, or add PR-lifecycle states that need a post-merge bookkeeping change.
