# Resonance — Architecture

This document is a lookup reference for the full stack, how the layers connect,
and why things were built the way they were. Read only the sections relevant to
the task, following the progressive documentation loading rule in `AGENTS.md`.

---

## Portfolio guest access

Set `GUEST_ACCESS=true` in Convex and build Next.js with
`NEXT_PUBLIC_GUEST_ACCESS=true` to show **Continue as guest** on Home and Login.
Both default to off. Disable the Convex setting to stop new sessions immediately.
The hourly cleanup continues when entry is disabled.

Better Auth's anonymous plugin uses normal sessions and profile provisioning.
The creation trigger adds a guestAccounts row indexed by user and expiry.
A shared token bucket allows ten registrations per minute with a burst of ten.
Guests sign out before switching accounts. A notice shows the cleanup
threshold in the visitor's local time. Profile and Settings omit synthetic email.

Guest uploads share a 50 MiB lifetime allowance. Each direct upload URL reserves
up to 25 MiB of remaining capacity. Successful finalization replaces this
reservation with the verified file size exactly once. Abandoned or rejected
uploads retain their reservation. Avatar registration charges the image and
any editable source. Deleting files does not restore the allowance. Signing out alone leaves contributions
visible until discard.

In the Convex dashboard, run the internal query `guests:listGuests` with `{}`
to preview the first 100 accounts by expiry. Match the username and copy the
Better Auth user ID. Run `guests:discardGuest` with `{"userId":"<id>"}` for
immediate intervention. This is destructive. Deleting a guest post also removes
its discussion. On surviving posts, deletion clears guest comment text and
preserves placeholders needed for replies. Never delete auth records by hand.

`guests:discardExpired` with `{}` queues eligible guests in batches and runs
hourly. Eligibility begins 24 hours after creation. Discard rechecks anonymous
status, revokes sessions, drains contributions through scheduled mutations,
then deletes the identity through the adapter so profile retirement runs.
Each guest stores the scheduled cleanup ID. Sweeps skip pending and running
jobs and retry cancelled or failed jobs. Check scheduled function failures and retry discard by ID if interrupted.
Guest usernames are read-only. Discard releases the original generated claim
before retirement. Unused uploads follow existing expiry jobs. Registered
username reservations, historical
view and growth metrics and thread placeholders can outlive the account.

## Custom profile photos

The lazy ImageCropDialog and image-crop utilities operate on local files.
The browser normalizes orientation and optimizes the uncropped frame once.
Crop percentages restore position and zoom across viewport sizes. Each edit
renders from that same source. Save sends both images to the authenticated
avatarUpload Node action. Sharp decodes and validates the square public crop
(up to 512 × 512 and 1 MiB) and private source (up to 2048 px and 768 KiB).

Only the crop enters file storage. The avatarSources table holds the optimized
bytes and framing indexed by the crop's storage ID. It has no source URL or
source file ID. getAvatarSource accepts only the expected identity revision
and looks up the authenticated owner's active photo. The editor fetches those
bytes on demand. Public identity reads never fetch them.

The owner-bound avatarClaims row expires after one hour. Expiry, replacement
and removal reclaim the associated source together with the unreferenced
crop. Identity saves accept an optional claim ID (replace), null (remove)
or omission (keep).

The revision check, claim consumption, users.avatarStorageId update and
unreferenced file deletion share a Convex transaction. Active and temporary
references protect photos from post media operations. The provider-owned
users.avatarUrl remains synchronized. Readers resolve storage first, falling
back to the provider when storage is missing. The editor alone receives the
provider URL separately and a custom photo flag.

Roll out backend support first. For rollback disable editing first and keep
the optional fields, ownership guards and expiry handler for existing data.

## Stack

| Layer     | Technology                                | Notes                                                   |
| --------- | ----------------------------------------- | ------------------------------------------------------- |
| Framework | Next.js 16 (App Router)                   | Server and client components; route handlers            |
| Backend   | Convex                                    | Database, serverless functions, real-time subscriptions |
| Auth      | Better Auth via `@convex-dev/better-auth` | Runs inside Convex, not in Next.js                      |
| UI        | shadcn/ui + Tailwind CSS v4               | Primitive components and utility styles                 |
| Forms     | React Hook Form + Zod                     | Client-side forms with schema validation                |
| Theming   | next-themes                               | Dark and light mode toggle                              |

## Roadmap and Feature Status

Product planning is separate from the runtime architecture. Scope, remaining
work, and delivery status live in [`ROADMAP.md`](../ROADMAP.md).
[`FEATURES.md`](../FEATURES.md) is the capability catalog for this revision, and
[`docs/status.md`](status.md) is the short resume note.

Deferred and optional items, including Trending (1.9), User Activity (1.10),
and the remaining Polish work (1.11), keep their original revisit conditions in
`ROADMAP.md` and are not dependencies for the author phase.

Repository tooling lives in `scripts/`. The dependency-free Git-index artifact
check runs before committing and in CI; its real-Git tests run with
`pnpm test:tooling`. Known local-only paths are ignored, while manual diff
inspection covers other artifact names. See [the PR workflow](PR_CHECKLIST.md).

---

## Directory Structure

```
resonance/
├── app/
│   ├── layout.tsx              # Root layout. ThemeProvider, ConvexClientProvider, Toaster
│   ├── globals.css
│   ├── fonts/                  # JetBrainsMono Nerd Font Propo WOFF2 + OFL text
│   ├── (workspace)/            # Authenticated author workspace; no global Footer
│   │   ├── layout.tsx          # WorkspaceShell auth boundary: sidebar at md+, workspace Navbar below md
│   │   ├── _components/WorkspaceLoading.tsx # Shared workspace loading placeholders
│   │   ├── create/
│   │   │   ├── layout.tsx      # Metadata-only child layout.
│   │   │   ├── page.tsx        # New, draft, and published-edit writing modes.
│   │   │   │                   # Loads the BlockNote editor via next/dynamic
│   │   │   │                   # ({ ssr: false }) and serializes the envelope
│   │   │   │                   # exactly once on submit; published edits update in place.
│   │   │   └── _components/
│   │   │       ├── PostBodyEditor.tsx   # Browser-only standard BlockNote adapter
│   │   │       │                        # with native menus, file controls, safe links,
│   │   │       │                        # uploads, code highlighting, and React Hook Form.
│   │   │       │                        # Never imported by server bundles.
│   │   │       ├── BodyFormattingToolbar.tsx # Shared formatting controls and body heading filter
│   │   │       ├── AuthoringSideMenu.tsx # Drag-safe block side menu (custom)
│   │   │       ├── BlockHandleMenu.tsx   # Click-opened handle menu; kept off the client entry
│   │   │       ├── MobileEditorToolbar.tsx # Touch bottom toolbar and keyboard viewport handling
│   │   │       ├── MobileEditorPanels.tsx  # Shared bounded Insert/Format/actions/colour panel bodies
│   │   │       ├── CoverAuthoring.tsx    # Cover dropzone and published-ratio preview above the title,
│   │   │       │                         # with replace/remove and recovery states
│   │   │       ├── compressCoverImage.ts # Browser-side cover downscale and WebP guardrail before upload
│   │   │       ├── MediaAuthoring.tsx    # Details-level inline media status, thumbnails
│   │   │       │                         # or glyphs, and replace/remove recovery
│   │   │       ├── ReviewSurface.tsx     # Frozen read-only preview; header owns Back and Publish/Update
│   │   │       ├── reviewReadiness.ts    # Review-entry media gates; final publish/update cover readiness
│   │   │       ├── reviewSnapshot.ts     # Reviewed content, cover intent, and submission builders
│   │   │       ├── useDraftRecovery.ts   # New/draft local recovery; published edits stay page-local
│   │   │       └── EditorAbandonDialog.tsx # Start fresh / Cancel update confirmation with blocked state
│   │   ├── profile/edit/       # Identity and selected-work editor.
│   │   ├── settings/page.tsx   # Appearance and Account configuration.
│   │   ├── dashboard/
│   │   │   ├── layout.tsx      # Metadata-only child layout under WorkspaceShell.
│   │   │   ├── page.tsx        # Dashboard route and editorial pick configuration.
│   │   │   ├── feed/
│   │   │   │   ├── page.tsx    # Private reader feed shell (static metadata, noindex).
│   │   │   │   └── _components/FeedContent.tsx # Client auth gate, fixed cutoff, bounded cursor pagination.
│   │   │   ├── notifications/
│   │   │   │   ├── page.tsx    # Private notifications shell (static metadata, noindex).
│   │   │   │   └── _components/ # Shared page/drawer list, responsive rows, expansion, and scoped deletion.
│   │   │   ├── drafts/page.tsx # Full owner-scoped draft list.
│   │   │   ├── published/page.tsx # Full current-author published list.
│   │   │   ├── analytics/page.tsx # Private author analytics: summary cards and follower chart.
│   │   │   ├── saved/
│   │   │   │   ├── page.tsx    # Private Saved page under WorkspaceShell.
│   │   │   │   └── _components/ # Paginated SavedSection, time grouping, and focus restoration.
│   │   │   ├── liked/
│   │   │   │   ├── page.tsx    # Private Liked page under WorkspaceShell.
│   │   │   │   └── _components/ # Paginated LikedSection, time grouping, and focus restoration.
│   │   │   └── _components/    # Dashboard overview, editorial carousel, and management sections.
│   │   │       ├── DraftManagementRow.tsx # Responsive draft rows with cover and Resume/Delete.
│   │   │       ├── PublishedRow.tsx     # Responsive published management presentation.
│   │   │       └── DeletePostDialog.tsx # Controlled draft/post deletion confirmation.
│   │   └── _components/        # Shell, sidebar, mobile drawer, utilities, and navigation.
│   │       └── WorkspacePreviewContext.tsx # Lets Review temporarily replace workspace navigation chrome.
│   ├── (public)/               # Shared public Navbar and focus boundary
│   │   ├── layout.tsx          # Persistent SiteShell
│   │   ├── (marketing)/        # Marketing footer and Home
│   │   │   ├── layout.tsx          # Selects the marketing footer.
│   │   │   ├── page.tsx            # Landing page. Authenticated visitors redirect to /dashboard.
│   │   │   └── _components/        # Hero, Showcase, Capabilities, and Closing CTA sections.
│   │   └── (site)/             # Reader routes and compact footer
│   │       ├── layout.tsx          # Selects the compact footer.
│   │       ├── blog/
│   │       │   ├── page.tsx        # Blog route. Server Component. Normalizes URL state.
│   │       │   ├── _components/    # Search, Topics, states, summaries, and paginated results
│   │       │   └── [postId]/
│   │       │       ├── page.tsx    # Post detail. fetchQuery + generateMetadata.
│   │       │       └── comments/             # Full conversation and server-loaded focused destinations.
│   │       ├── u/[username]/
│   │       │   ├── page.tsx        # Public author page. Server Component. Resolves the requested
│   │       │   │                   # spelling via api.usernames.resolveUsername, redirects owned
│   │       │   │                   # non-canonical spellings to the lowercase address, and calls
│   │       │   │                   # notFound() for unknown/reserved/deleted names. fetchQuery for
│   │       │   │                   # the public identity and showcase, fetchAuthQuery for viewer
│   │       │   │                   # state; the canvas and its live work render on the client.
│   │       │   ├── not-found.tsx   # Route-scoped 404 shared with the missing-profile path.
│   │       │   ├── _components/
│   │       │   │   ├── AuthorProfile.tsx   # Client. Approved canvas: hero band with static waves,
│   │       │   │   │                       # kicker, introduction, socials, stats, action, and the
│   │       │   │   │                       # live identity and viewer subscriptions.
│   │       │   │   └── AuthorShowcase.tsx  # Client. Bounded live work: three cards, three per
│   │       │   │                           # reveal, latest-three fallback, catalogue link.
│   │       │   └── posts/
│   │       │       ├── page.tsx    # Public catalogue. Resolves the same address, 404s like the
│   │       │       │               # profile, and renders a compact header over the client list.
│   │       │       └── _components/
│   │       │           ├── AuthorCatalogue.tsx        # Client. usePaginatedQuery of
│   │       │           │                              # profiles.listAuthorPosts, 12 a page, live.
│   │       │           └── CatalogueQueryBoundary.tsx # Class boundary; Retry remounts the
│   │       │                                          # subscription from page one.
│   │       ├── notifications/page.tsx # Redirects to /dashboard/notifications.
│   │       ├── feed/page.tsx          # Redirects to /dashboard/feed.
│   │       ├── saved/page.tsx    # Redirect to /dashboard/saved.
│   │       └── liked/page.tsx    # Redirect to /dashboard/liked.
│   ├── auth/                   # Auth pages. Isolated layout. No Navbar.
│   │   ├── layout.tsx          # Responsive full-height layout; full-width
│   │   │                       # mobile form, desktop card, Back button
│   │   ├── login/
│   │   └── sign-up/
│   └── api/                    # Next.js route handlers (Better Auth HTTP handler)
│
├── convex/
│   ├── schema.ts               # DB schema: source tables, username claims, plus bounded Discover projections and counters
│   ├── auth.config.ts          # Convex auth config. Registers Better Auth provider.
│   ├── auth.ts                 # Creates the Better Auth instance; reads SITE_URL.
│   │                           # Google + GitHub OAuth with profile field mapping;
│   │                           # 30-day absolute session cap with refresh disabled;
│   │                           # user onCreate/onDelete triggers run in the account write.
│   ├── http.ts                 # Registers Better Auth HTTP routes on Convex router
│   ├── posts.ts                # attempt-bound saveDraft/publishPost/updatePublishedPost (owner-scoped drafts,
│   │                           # published edits, tag validation,
│   │                           # and claim transitions),
│   ├── writeAttempts.ts        # Author-bound write reservations, fingerprints, expiry,
│   │                           # and successful outcome replay
│   │                           # owner-bound upload session lifecycle and detail URL hydration;
│   │                           # getPosts, getPostById, getPostsByAuthorId,
│   │                           # countPosts queries (countPosts reads the stats table);
│   │                           # publish/edit synchronization updates Discover projections;
│   │                           # deletion hides source/projection immediately and starts cleanup
│   ├── discover.ts             # Public Latest, Search, Topics, and Topic-post queries
│   ├── discoverProjection.ts   # Shared compact/Search synchronization, repair, and indexed invariants
│   ├── pendingUploads.ts       # Owner-bound inline upload sessions, finalization,
│   │                           # failed-submit cleanup, and bounded expiry cleanup
│   ├── sessionMediaClaims.ts   # Short-lived owner/session media protection,
│   │                           # bounded renewal, release, consumption, and cleanup
│   ├── pendingPostEdits.ts     # One pending published update per post: ownership/version checks,
│   │                           # same-post promotion, and pending-draft cleanup
 │   ├── postDeletion.ts         # Versioned, leased bounded cleanup jobs for published
 │   │                           # deletion and draft/published-edit upload reclamation
│   ├── comments.ts             # createComment, paginated comments, and bounded getCommentDestination query
│   │                           # (paginated, enriches authorAvatarUrl, isLiked, likeCount)
│   ├── likes.ts                # toggleLike + toggleCommentLike mutations (idempotent), plus
│   │                           # private paginated liked-post summaries; uses
│   │                           # by_postId_and_userId for toggles and
│   │                           # by_userId_and_createdAt for viewer pagination
│   ├── follows.ts              # toggleFollow (idempotent) + isFollowing + getFollowCounts;
│   │                           # keeps denormalized users.followerCount and
│   │                           # users.followingCount in sync. Two indexes:
│   │                           # by_followerId_and_followingId (1.4) for the
│   │                           # "is X following Y?" check, by_followingId
│   │                           # for the reader-feed fan-out's ordered scan.
│   ├── analytics.ts            # Signed-in unique post-view recording and private
│   │                           # author summary. Owns transactional author view/
│   │                           # like counters and UTC daily follower-growth buckets;
│   │                           # getSummary returns a dense trailing 30-day series.
│   ├── postSummary.ts          # Shared post hydration and collection summary validator;
│   │                           # addedAt comes from each bookmark/like record, not the post.
│   ├── bookmarks.ts            # toggleBookmark (idempotent) + isBookmarked +
│   │                           # getBookmarkedPosts (paginated). Private reading
│   │                           # list — no denormalized counters. Mirrors likes
│   │                           # minus the count patches; index is userId-first.
│   ├── notificationEvents.ts   # Shared transactional writer for follows, post likes,
│   │                           # comments, and comment likes; self-action exclusion,
│   │                           # event dedupe, follow allowance, and bounded excerpts.
│   ├── notifications.ts        # O(1) unread count; paginated actor/post/comment
│   │                           # hydration; owner-scoped per-row and bulk read;
│   │                           # bounded counts and scoped deletion continuations.
│   │                           # Writes keep users.unreadNotificationCount in step.
│   │                           # Daily read/unread cleanup uses by_readAt and
│   │                           # by_readAt_and_createdAt in fixed-cutoff batches;
│   │                           # unread deletions patch recipient counters atomically.
│   ├── feed.ts                 # Private getFeed query plus 30-day materialized
│   │                           # fan-out, follow backfill, unfollow deletion,
│   │                           # and bounded expiration cleanup.
│   ├── profilePostCount.ts     # Transactional profile count adjustment helper.
│   ├── crons.ts                # Daily notification/feed expiration; media/write cleanup
│   │                           # and stale deletion recovery at their own intervals.
│   ├── stats.ts                # getStats query + incrementPostCount internal
│   │                           # mutation (single-row denormalized counter)
│   ├── users.ts                # syncUser (converges accounts through
│   │                           # accountProvisioning.ts), getCurrentUser, and getUserProfile
│   │                           # plus Discover rename repair; identity edits live in profiles.ts
│   ├── profileModel.ts         # Shared profile validators, stored-identity mapping,
│   │                           # revision-checked identity/selection helpers, bounded
│   │                           # card hydration, ID-only existence checks, and
│   │                           # deleted-selection cleanup. Not registered.
│   ├── profiles.ts             # Public identity, featured-selection, showcase,
│   │                           # and catalogue reads plus authenticated identity
│   │                           # and selected-work edits
│   ├── usernameModel.ts        # Shared transactional claiming: indexed claim lookup,
│   │                           # classification, revision checks, real rate-limiter
│   │                           # consumption, and claim/selection writes. Not registered.
│   ├── usernames.ts            # Authenticated claim and minimal public availability
│   │                           # APIs plus internal bounded permanent retirement on
│   │                           # the configured account-deletion callback.
│   ├── accountProvisioning.ts  # Shared profile create/refresh from Better Auth identity;
│   │                           # guarantees one generated username. Not registered.
│   ├── welcome.ts              # One-time dashboard welcome state and account-persisted
│   │                           # dismissal (getWelcomeState, dismissWelcome).
│   ├── rateLimiter.ts          # Transactional one-token allowances for username claims
│   │                           # and follow notifications; periods and keys are in Features.
│   ├── convex.config.ts        # Mounts the app's Convex components (the rate-limiter).
│
├── components/
│   ├── ui/                     # shadcn/ui primitives (Button, Card, Input, etc.)
│   └── web/
│       ├── ConvexClientProvider.tsx  # Convex + Better Auth session bridge.
│       │                           # Wraps children in <AuthSync>.
│       ├── AuthSync.tsx         # Fires users.syncUser on every auth state change,
│       │                       # with a recoverable retry banner on failure
│       ├── WelcomeDialog.tsx    # Dashboard-scoped one-time welcome; account-persisted dismissal
│       ├── PostViewTracker.tsx  # Non-visual signed-in post-detail view recorder
│       ├── Navbar.tsx           # Public reading nav and workspace mobile bar; account dropdown.
│       ├── MobileNavMenu.tsx    # Surface-aware mobile drawer and shared AppNavigation.
│       ├── NotificationBell.tsx  # Auth-only self-subscribing bell with unread badge;
│       │                          # opens a Radix Sheet containing NotificationsList.
│       │                          # Visible beside the mobile hamburger as well.
│       ├── NotificationLink.tsx  # Guarded Next navigation with intent prefetch.
│       │                          # lib/notification-navigation.ts adds delayed status feedback.
│       ├── Footer.tsx           # Site-wide footer. Links from lib/constants/footer.ts.
│       ├── FooterCTA.tsx        # Auth-aware CTA card rendered inside Footer
│       ├── AuthCTA.tsx          # Auth-aware CTA button ("Write a Post" / "Get Started")
│       ├── CommentSection.tsx   # Client: open paginated conversation section + shared composer
│       ├── CommentComposer.tsx  # Root/reply composer with target chip, drafts, and auth return
│       ├── CommentDestination.tsx # Focused conversation layout with header Copy link
│       ├── ConversationPostHeader.tsx # Shared post context for conversation pages
│       ├── CommentTimestamp.tsx # Relative timestamp, permalink variant, accessible full date
│       ├── CommentCard.tsx      # Open comment row with Author/You badges and More menu
│       ├── LikeButton.tsx       # Client: heart toggle + count, auth-gated
│       ├── LikeToggle.tsx      # Generic like-toggle primitive (auth redirect, transition,
│       │                       # optimistic state sync, toasts) — wrapped by LikeButton/CommentLikeButton
│       ├── CommentLikeButton.tsx # Thin LikeToggle wrapper bound to toggleCommentLike;
│       │                       # rendered on each CommentCard
│       ├── FeedPostCard.tsx     # Feed row: stacked below lg, 50/50 at lg, 40/60 at xl;
│       │                        # 3:2 cover fills the row at lg+, author line, title, tags,
│       │                        # engagement, and Read. No excerpt.
│       ├── BlogPostCard.tsx     # Blog row: 16:9 cover that fills the row at md+, title,
│       │                        # author line, tags, static like count, Save, and Read. No excerpt.
│       ├── CollectionPostCard.tsx # Saved/Liked presentation: 3:2 cover, byline after
│       │                         # title, tags under the cover, page-specific action,
│       │                         # and a flat mobile row. Composes PostCardCover,
│       │                         # PostAuthorLine, and PostTags.
│       ├── CollectionGroupList.tsx # Session-scoped collapsible Today/Yesterday/rolling-window groups;
│       │                         # left chevron, label, loaded count, and expanded surface.
│       ├── CoverImage.tsx       # Shared cover: renders the resolved custom URL or a
│       │                        # blank muted fallback; the containing frame owns
│       │                        # borders and clipping. Cards, the reader, and Review agree;
│       │                        # published surfaces render through PostCover. Server-component safe.
│       ├── PostCardCover.tsx    # Shared post-card cover frame: ratio below the card's
│       │                        # horizontal breakpoint, clipping, and a full-height
│       │                        # row cover at that breakpoint; cards supply server-safe
│       │                        # or retry-capable images. Server-component safe.
│       ├── PostCover.tsx        # Published 16:9 cover frame: one ratio, one clip,
│       │                        # no height cap, and the single crop/focal seam.
│       │                        # Server-component safe; a caller's aspect-* cannot override.
│       ├── PostArticleHeader.tsx # Shared reader/Review title, attribution, dates, and topics;
│       │                         # links and optional author actions are reader-only.
│       ├── PostBody.tsx         # Pure Server Component renderer for structured bodies,
│       │                         # including hydrated inline images.
│       │                        # No "use client", no dangerouslySetInnerHTML, no sanitizer dep.
│       │                        # Maps supported BlockNote blocks to explicit elements; unsafe link
│       │                        # protocols (non http/https/mailto) render as text. Used only on
│       │                        # /blog/[postId]; cards and metadata use extractPlainText instead.
│       ├── HighlightedCode.tsx  # Server-rendered Shiki token spans with plain-text fallback.
│       ├── PostBodyPreview.tsx  # Synchronous client preview renderer used by Review.
│       ├── HighlightedCodeClient.tsx # Client Shiki highlighting for the Review preview.
│       ├── post-body-shared.tsx # Pure inline/alignment/media helpers shared by both renderers.
│       ├── TagPill.tsx          # Shared linked tag pill.
│       ├── PostTagSelector.tsx  # Controlled tag grid capped at five selections, shadcn Checkbox rows.
│       ├── EmptyState.tsx       # Icon + title + description + optional CTA primitive
│       ├── SectionHeading.tsx   # Heading with optional count + right-side action slot
│       ├── AuthorPostCard.tsx   # Reader-facing author-work card: a bounded
│       │                       # 3:2 tile or a larger featured tile at lg
│       │                       # and up with the cover on top; one anchor,
│       │                       # title, published date, static tags, like
│       │                       # count, and a sibling cover-recovery Retry.
│       ├── AuthorJoinedDate.tsx # Hydration-safe `Joined {calendar|relative}` label with a
│       │                       # visible-tab refresh timer and visibilitychange catch-up.
│       ├── HarmonicWaves.tsx    # Static, aria-hidden hero-band artwork (accent via
│       │                       # currentColor). No motion or interactivity.
│       ├── ProfileStats.tsx     # Reactive `{n} Followers · {n} Following` row rendered
│       │                       # in AuthorProfile's profile row. Subscribes to
│       │                       # follows.getFollowCounts — bumps live when toggleFollow
│       │                       # patches the users doc. New count-type stats must extend
│       │                       # getFollowCounts, never subscribe to getUserProfile (see
│       │                       # Follows spec's Forward pointers).
│       ├── FollowButton.tsx     # Self-contained follow/unfollow button for the profile
│       │                       # rightAction slot. Owns its toggleFollow mutation, the
│       │                       # optimistic label state, and the success toast. Mirrors
│       │                       # LikeToggle's behavior; the count bump lives in ProfileStats.
│       ├── BookmarkButton.tsx   # Self-contained save/unsave button for posts,
│       │                       # mirrors FollowButton's structure (own useMutation +
│       │                       # useQuery(isBookmarked)). Auth-gated redirect;
│       │                       # no count (bookmarks are private). Rendered on
│       │                       # post-card footer and the post detail action row.
│       ├── ProfileActionButton.tsx # Owns the profile's single rightAction slot. Renders
│       │                       # Edit Profile (own profile), FollowButton (someone else),
│       │                       # or a redirect-to-login Follow (anonymous). Consolidates
│       │                       # the previous EditProfileButton with the follow affordance
│       │                       # so both don't each issue a getCurrentUser subscription.
│       ├── UserAvatar.tsx       # Avatar with DiceBear fallback + initials.
│       └── theme-toggle.tsx     # Dark and light toggle
│
├── schemas/                    # Zod validation schemas (repo root, shared)
│   ├── auth.ts                 # signUpSchema, loginSchema
│   ├── blog.ts                 # postSchema
│   └── comment.ts              # commentSchema (body + postId)
│
└── lib/
    ├── auth-server.ts          # Next.js server-side auth helpers
    ├── auth-client.ts          # Browser-side authClient (sign-in, sign-up, sign-out)
    ├── avatar.ts               # DiceBear fallback URL + initials helpers
    ├── post-capacity.ts        # Shared Unicode measurements, structural and author-name limits,
    │                           # source/final-document budgets, and Search-corpus capacity.
    ├── blocknote-contract.ts   # Finite default-block projection, media gate, and storage extraction.
    ├── heading.ts              # Shared H2-H6 normalization; H1 belongs to the page title.
    ├── post-content.ts         # Dependency-free blocknote@1 envelope types, parser,
    │                           # structural validator, extraction, and compact excerpts.
    │                           # Imported by Convex (saveDraft/publishPost), Zod (postSchema), post cards, metadata, and
    │                           # PostBody. Never imports BlockNote packages.
    ├── code-languages.ts       # Canonical code-block IDs, labels, aliases, and Shiki grammars.
    ├── safe-link.ts            # Shared http/https/mailto author-link validator.
    ├── cover.ts                # Shared cover URL resolver; null renders the blank fallback.
    ├── collection-time-groups.ts # Rolling local-time buckets and labels for Saved/Liked.
    ├── collection-group-storage.ts # Session-scoped collapsed group keys per user and collection.
    ├── comment-draft.ts        # Session-scoped comment drafts and account isolation.
    ├── use-list-focus-restore.ts # Shared list focus restoration after removal or pagination.
    ├── profile-identity.ts     # Profile identity types, code-point limits, and normalizer.
    ├── profile-socials.ts      # Social platform allowlists and URL validation/canonicalization.
    ├── profile-joined-date.ts  # UTC calendar and relative join-date formatting.
    ├── username.ts             # Shared username spelling rules, reserved names,
    │                           # canonical lowercase derivation, and profile-path builder.
    ├── use-inline-image-upload.ts # Owner-bound BlockNote file upload and preview lifecycle hook.
    ├── shiki/
    │   ├── code-highlighter.generated.ts # Generated editor grammars and themes.
    │   └── highlight-code.ts   # Server-side dual-theme token rendering adapter.
    └── constants/
        ├── seo.ts              # SITE_NAME, getSiteUrl(), truncateForDescription()
        ├── footer.ts            # Footer site name, nav links, social links
        ├── post-tags.ts         # Fifteen canonical values, max count, pure validators
        └── profile-countries.ts # Approved selectable country snapshot with source/license note
```

---

## Shared component treatments

Post Like and Bookmark controls share their compact, reader, collection, and
icon presentation mapping in `components/web/post-action-presentation.ts`;
their state, labels, and behavior remain in the individual controls. Draft and
published management rows share action styling in
`app/(workspace)/dashboard/_components/management-action-styles.ts`. Their
layout and action handlers remain in each row. Generated UI primitives remain
regenerable; established reader/editor geometry and navigation, comment,
collection, and notification spacing exceptions remain in [Spacing](SPACING.md)
and [Density](DENSITY.md). [Components](COMPONENTS.md) describes usage rules.

## Spacing system

`app/globals.css` defines application spacing roles and Tailwind aliases;
`lib/utils.ts` registers their names for class-conflict resolution. Consumers
choose role utilities at their existing responsive breakpoints. Page shells,
shared section headings, cards, author pages, marketing, Dashboard, forms,
standard dialogs and comments adopt them without changing component structure,
content-width constraints, reader/editor rhythm or control/list density.
Participating forms use the scoped `spacing-form` and `data-spacing-*` hooks;
generated `Field`/`FieldGroup` defaults remain untouched.
[Spacing](SPACING.md) owns the role values, current adoption and exceptions;
[spacing evidence](SPACING_EVIDENCE.md) owns verification and remaining acceptance.

## Surface system

`app/globals.css` owns app surface roles alongside the typography overrides.
Existing components opt into `surface-*` classes; generated portal content is
mapped by its `data-slot`. Generated `components/ui/` files stay regenerable.
The palette, global control radius/shadow tokens, typography, spacing, layouts,
and responsive breakpoints remain independent of these surface rules.

| Surface                   | Fill and boundary                                                 | Corners               |
| ------------------------- | ----------------------------------------------------------------- | --------------------- |
| Permanent panel           | Existing card fill, full theme border, no resting shadow          | 12px                  |
| Post card                 | Existing card fill, full theme border, no resting shadow          | Shared 8px            |
| Flat list row             | Existing parent/unread fill, softer divider, no resting shadow    | Existing square shape |
| Menu/popover              | Overlay fill, full theme border, menu shadow                      | 10px                  |
| Dialog, including Welcome | Overlay fill, full theme border, dialog shadow                    | 12px                  |
| Code block                | Muted fill, full theme border, no shadow                          | 8px                   |
| Reader/Review cover       | Muted fallback, full theme border, no shadow                      | 12px                  |
| Separate thumbnail        | Muted fallback, full theme border, no shadow                      | 8px                   |
| Toast/account setup alert | Overlay fill, full theme border, menu shadow                      | 10px                  |
| Tooltip                   | Existing inverted foreground/background fill; no border or shadow | 10px                  |

Full borders are 1px `--border`. Comment/list dividers use the same token at
70% opacity. Sticky chrome boundaries and the desktop sidebar edge retain
full-strength borders. Decorative base rings are replaced on affected surfaces;
focus outlines and authored interaction rings remain intact. Attached post-card
covers share the card's outer edge, without another outline or cover/text seam.
`CoverImage` supplies the muted fallback fill; its containing frame owns borders
and corner clipping. Missing-cover handling is defensive; publishing still
requires a cover.

The two resting elevation values are identical in both themes:

- Menu/popover/toast: `0 2px 8px rgb(0 0 0 / 0.08)`.
- Dialog/exposed notifications-drawer edge: `0 4px 16px rgb(0 0 0 / 0.12)`.

Dialogs and the notifications drawer retain a 10% black backdrop and 4px blur
where supported. Full-width mobile navigation keeps its existing shape and
width. The notifications drawer remains full width below 640px and capped at
48rem above; the desktop sidebar stays at 312px expanded and 54px collapsed.
The navbar, sidebar, Create/Review toolbars, and notifications header keep
opaque existing backgrounds and full-strength boundary borders, without
resting shadows.

Feed/Blog cards stay flat below 768px; Saved/Liked cards stay flat below 640px.
Management keeps bordered mobile cards and divided wider rows. Auth containers
stay flat below 640px. Article comments and the focused conversation use one
open comment row with dividers between top-level threads; the old card-in-card split and
the separate conversation card treatment are removed. Author and You badges, the
plain ownership label, the timestamp permalink, and the More menu are shared across
both surfaces. Notification unread highlighting remains intact.

Create keeps its seamless muted/50 canvas. Its empty required-cover upload
target keeps muted/30 fill, a dashed border and 12px corners. Other existing
inset summaries, controls, status treatments and recovery callouts keep their
established designs. Code-block roles cover reader, Review and BlockNote;
syntax, fonts, wrapping and scroll behaviour stay unchanged. Inline code is
outside the block-surface role.

The landing preview surface uses a tight 2px radius; the marketing hero and
closing CTA retain the bordered gradient panel treatment. Dark ghost
buttons have no resting border; disabled
ghost buttons use muted text without a border or background in both themes.
Other interaction-state redesign is separate; keyboard focus remains visible.
Verification and retest triggers live in [surface evidence](SURFACES_EVIDENCE.md).

## Typography

`app/globals.css` owns two independent scales, and `app/layout.tsx` registers
the fonts.

The document scale (`--text-h1` to `--text-h6`, `--text-small`, `--text-tiny`)
belongs to the published reader and Review preview. The reader body stays at
18px, post headings use Neuton, and the editor keeps its own BlockNote editing
scale.

Interface surfaces use these named roles:

| Role                 | Size                           | Weight | Line height | Use                                             |
| -------------------- | ------------------------------ | ------ | ----------- | ----------------------------------------------- |
| `type-page-title`    | 1.5rem; 1.875rem at 40rem plus | 600    | 1.2         | Ordinary app page headings                      |
| `type-section-title` | 1.25rem                        | 600    | 1.3         | Section headings and dialog titles              |
| `type-card-title`    | 1.125rem                       | 600    | 1.3         | Named content in cards and rows                 |
| `type-lead`          | 1.125rem                       | 400    | 1.5         | Introductory text beneath a page title          |
| `type-body`          | 1rem                           | 400    | 1.5         | Interface prose, excerpts, table data and input |
| `type-control`       | 1rem                           | 500    | 1.4         | Buttons, navigation, labels and table headings  |
| `type-supporting`    | 0.875rem                       | 400    | 1.5         | Metadata, captions and timestamps               |
| `type-code`          | 0.875rem                       | 400    | 1.5         | Inline and block code                           |

All interface roles other than code use Work Sans and normal tracking except
the page title, which uses -0.02em. Rem sizes scale with the root text size.
Scoped `data-slot` overrides in `app/globals.css` apply the control, card and
dialog-title roles to generated shadcn primitives, so `components/ui/` stays
regenerable. Inputs and textareas keep 1rem/400 with a 1.4 line height rather
than the control role's 500/1.4. Apply roles directly at usage sites elsewhere
and remove conflicting `text-*` or `font-*` utilities when adding one.

Retained exceptions: notification rows (14px message, 12px timestamp and
badge), PR #131 topic typography (`TagPill`, `PostTags`, `BlogTopicsMenu`),
dense overlay items (menus, tooltips, country picker options, `xs`/`sm`/icon
buttons), and expressive display text (wordmarks, marketing headings, author
names, the welcome dialog and analytics numbers).

The code role uses JetBrainsMono Nerd Font Propo, registered locally with
`preload: false`; provenance and the OFL license are in `app/fonts/README.md`.
ASCII advances stay monospaced for column alignment, calt ligatures are enabled,
and code soft-wraps below 40rem and scrolls horizontally at 40rem and wider.

## Component Organization

```
components/
├── ui/          shadcn/ui primitives.
│                Re-generate via the shadcn CLI if any changes need to be made.
│                (Button, Card, Input, Textarea, Field, Skeleton, etc.)
│
└── web/         App-level components. Everything specific to Resonance.
    ├── ConvexClientProvider.tsx
    │     Wraps the entire app tree. Sets up ConvexBetterAuthProvider
    │     with NEXT_PUBLIC_CONVEX_URL. Must be a client component
    │     ("use client") because it manages a real-time WebSocket.
    │     Wraps children in <AuthSync> so user records stay in sync.
    │
    ├── AuthoringExitProvider.tsx
    │     Root exit coordinator mounted in app/layout.tsx inside the auth
    │     providers. Editors register their session contract; app-link
    │     clicks, Back/Forward traversals, and sign-out requests are decided
    │     by lib/authoring-exit-policy.ts and surfaced one at a time.
    │     Without a registered editor, navigation stays transparent but
    │     sign-out still asks for confirmation.
    │
    ├── AuthoringExitDialog.tsx
    │     Light/strong/blocking exit surfaces with bounded viewport,
    │     Escape-as-Cancel, and focus restoration.
    │
    ├── SignOutDialog.tsx
    │     Light sign-out confirmation for clean or non-editor sessions.
    │
    ├── PasswordInput.tsx
    │     Password field with an accessible show/hide toggle used by the
    │     login and sign-up forms.
    │
    ├── AuthSync.tsx
    │     Client component mounted inside ConvexClientProvider. Fires
    │     the users.syncUser mutation whenever auth state changes. The
    │     account-created trigger provisions new user records; AuthSync
    │     converges and refreshes them. Existing display names remain
    │     author-owned while email and OAuth avatar stay synced.
    │
    ├── Navbar.tsx
     │     Reads auth state with useConvexAuth(). Reactive to the
     │     Convex session, not to the Better Auth client directly.
│     Authenticated users get Dashboard and Write actions plus the shared
│     AccountMenu (profile, saved, liked, settings, logout). AccountMenu keeps
│     menu focus behavior and delegates sign-out to account-actions.ts.
│
│     AccountMenu owns authenticated account-menu presentation and links;
│     account-actions.ts shares Better Auth sign-out behavior with menus and
│     the Settings page without coupling Settings to dropdown UI.
│
│     ThemePreferenceControl uses next-themes' stored theme preference
│     (light, dark, or system), not the resolved runtime theme.
    │
    ├── Footer.tsx / FooterCTA.tsx / AuthCTA.tsx
    │     Footer is the site-wide footer (quick links, socials,
    │     copyright; link data lives in lib/constants/footer.ts).
    │     FooterCTA is the auth-aware CTA card inside it, and AuthCTA
    │     is the same pattern as a standalone button used on the
    │     landing and blog heroes: authenticated → "Write a Post"
    │     (/create), unauthenticated → the caller's label and destination
    │     (default "Get Started" → /auth/login; the landing passes
    │     "Start writing" → /auth/sign-up).
    │
    ├── LikeButton.tsx
    │     Heart toggle with like count, rendered on post cards and
    │     the post detail page. Auth-gated; initial state comes from
    │     the server-rendered post (isLiked, likeCount) and stays in
    │     sync with the live query after toggling.
    │
    ├── LikeToggle.tsx
    │     Generic like-toggle primitive shared by post and comment like
    │     buttons. Owns auth-redirect, the useTransition in-flight state,
    │     the optimistic render-time state sync (no useEffect), and Sonner
    │     toasts. The wrapper components own `useMutation` (so the
    │     mutation arg name — postId vs commentId — stays correct and
    │     type-safe) and pass an already-bound `onToggle` callback.
    │
    ├── CommentLikeButton.tsx
    │     Thin LikeToggle wrapper bound to `api.likes.toggleCommentLike`.
    │     Renders the heart + count on each CommentCard; owns the
    │     `useMutation` call and passes `onToggle={() =>
    │     toggleCommentLike({ commentId })}`. The shared like UX (auth,
    │     transition, toasts) lives in LikeToggle.
    │
    ├── CommentSection.tsx
    │     Client component. Displays the open paginated conversation for a
    │     single post and mounts the shared CommentComposer. Uses
    │     usePaginatedQuery for "Show more comments" support.
    │
    ├── CommentComposer.tsx
    │     Shared root and reply composer used by CommentSection and
    │     CommentDestination. Owns useMutation(api.comments.createComment),
    │     React Hook Form + Zod validation, auth gating, the target chip,
    │     draft recovery, and Sonner feedback.
    │
    ├── CommentCard.tsx
    │     Open comment row. Shows the author link, Author/You badges, relative
    │     timestamp, body, and the Reply/Like/More actions. More contains Copy
    │     link, Edit, and Delete. Reply is hidden on the viewer's own comment.
    │     Own comments use a plain You label without a background.
    │
    ├── EmptyState.tsx
    │     Shared "no content yet" primitive. Icon + title + optional
    │     description + optional CTA. Used by the author catalogue's
    │     empty state and the reader collections (no comments, empty
    │     search, etc.).
    │
    ├── SectionHeading.tsx
    │     Shared heading primitive. Title with optional inline count +
    │     label and a right-side action slot. Used by profile and
    │     collection sections.
    │
    ├── AuthorPostCard.tsx
    │     Reader-facing card for the author page and catalogue: a bounded
    │     3:2 tile or a larger featured tile at lg and up with the cover on
    │     top, a single anchor over the cover, title, published date, static
    │     tags, and like count, plus a cover-recovery Retry that is a sibling
    │     of the anchor.
    │
    ├── AuthorJoinedDate.tsx
    │     Hydration-safe `Joined` label rendering the calendar or
    │     relative format. Refreshes on mount, on a visible-tab minute
    │     interval, and on visibilitychange; timers stop while hidden.
    │
    ├── HarmonicWaves.tsx
    │     Static, aria-hidden harmonic-wave artwork drawn in the author
    │     hero band. No motion, no interactivity.
    │
    ├── UserAvatar.tsx
    │     Avatar with DiceBear fallback. Accepts avatarUrl, name, and
    │     userId. Falls back to initials on whitespace / empty names.
    │
    └── theme-toggle.tsx
          Wraps next-themes' useTheme(). Toggling updates a class on
          <html>; Tailwind picks it up via the dark: variant.
```

---

## Layouts and Route Groups

```
app/
├── layout.tsx          Root layout. Providers that must wrap everything:
│                         ThemeProvider, ConvexClientProvider, Toaster
│
├── (public)/
│   ├── layout.tsx      Persistent SiteShell and public navigation focus.
│   ├── (marketing)/    Home and marketing footer.
│   └── (site)/         Reader routes, legacy redirects, and compact footer.
│
├── (workspace)/
│   └── layout.tsx      WorkspaceShell owns the auth boundary and renders
│                       the sidebar at md+ and the workspace Navbar below md
│                       around /dashboard/*, /create, /settings and /profile/edit,
│                       without a site Footer.
│                       Review temporarily replaces both navigation surfaces.
│
└── auth/
    └── layout.tsx      Full-screen centered layout.
                        No Navbar. Has a Back button.
                        Auth pages are deliberately isolated so there is
                        no visual chrome distracting from the form.
```

Workspace lists and previews share `WorkspaceLoading`, which reserves space for
rows, cards, or metrics while retaining a labelled loading status. Animation is
disabled for reduced motion. Authentication and action loading remain separate.

Page-specific components that only one route uses live next to that route in
a `_components/` folder (e.g. `app/(public)/(marketing)/_components/` for the landing
sections, `app/(public)/(site)/u/[username]/_components/` for the profile page). Shared
components live in `components/web/`.

Route groups are a Next.js App Router convention: the parentheses mean a group
name is not part of the URL. For example, `/blog` resolves to
`app/(public)/(site)/blog/page.tsx`.

### Discover Projections, Topics, and URL State

`posts` remains the source of truth. Discover maintains four bounded read
models: compact `discoverPosts` summaries for Latest and result rendering,
`discoverPostSearch` for the complete full-text corpus stored once in
`searchableText` (with source ID, title, and author metadata, but no duplicate
body field),
`discoverPostTopics` for Topic listings, and `topicStats` for active
canonical-topic counts. `discoverPosts` has `by_postId`, `by_authorId`, and
`by_publishedAt`, plus `by_authorId_and_publishedAt` for author catalogues;
`discoverPostSearch` has `by_postId`, `by_authorId`, the full-text
`search_searchableText` index, and `search_title_and_authorId` for author-scoped
title search. Topic rows use
`by_tag_and_publishedAt`, `by_postId_and_tag`, and `by_postId`; counters use
`topicStats.by_tag`. Indexed lookups enforce one post projection per source
post, one Topic row per `(postId, tag)`, and one counter per canonical tag.

Draft writes remain private and do not create Discover or Search rows. Publish
and published-edit mutations preflight the required, usable cover along with
final-document and complete-corpus
capacity before changing the source, then synchronize affected projection rows
and counters transactionally. A bounded author rename continuation verifies
and replaces only the known author suffix in `searchableText`. Published
deletion removes the
source and projection immediately, then drains upload claims, comments,
comment likes, likes, bookmarks, views, notifications, and feed rows through
durable bounded cursor continuations while correcting derived counters. Like
and view deletion reconciles damaged or missing author analytics from the
remaining author counters, then decrements it in the same transaction as each
source-row deletion; zero/underflow states do not stall cleanup. Topic rows validate their
canonical stats before any projection deletion. Draft deletion removes the
draft immediately and schedules a separate bounded upload-claim cleanup job.
Deletion jobs carry leases and are resumed by an indexed internal watchdog when
their lease expires.

The `/blog` Server Component normalizes URL state once. `/blog` defaults to
Latest, `q` selects Search, and a valid canonical `tag` selects a paginated
Topic listing; a non-empty `q` takes precedence over `tag`, and incompatible
parameters are removed from mode-switch links. Search uses native Convex
full-text relevance over title, extracted body text, and current author name.
Latest and Topic results use indexed, bounded pagination by `publishedAt`.
Result pages hydrate only their bounded rows through `discoverPosts`, resolving
cover URLs and each author's avatar and username after the page is known.
Missing projection rows are omitted rather than exposing incomplete summaries.

The projected `commentCount` and `likeCount` values are copied during publish
and published-edit synchronization, then kept aligned by the like and comment
mutations through the same transaction.

The route composes `DiscoverSearch`, `BlogTopicsMenu`, `StickyBlogFilter`,
`ResultsAnchorScroll`, `BlogPostList`, `BlogPostCard`, `DiscoverStates`, and
`DiscoverTopics`. Search remains first. Below `xl`, a closed-by-default Topics
menu shares a square, same-height row with search at `sm` and up, then stacks
as a full-width bar below `sm`; its overlay panel does not move the results.
The sticky filter measures the compact navbar, keeps its border, and tucks 1px
under it; short landscape viewports make the navbar static and pin the filter
at the top. At `xl` and up, the page uses a dominant main column and a narrower
Topic rail. The authenticated Feed empty
state links to `/blog` as its recovery path. Hot is not rendered or
implemented because its ranking formula and time window remain deferred.

### Post Tags and Legacy Post Reads

Posts store a required `tags: string[]` field. New create requests validate the
canonical sixteen-value list and reject duplicates or more than five tags in
both Zod and Convex.

Legacy `getPosts` remains available for its existing consumers. Discover does
not scan the source `posts` table or filter tag arrays in memory; its public
queries read the bounded projection access paths described above.

### Post Body Authoring and Rendering

Posts are authored with the installed standard BlockNote interface and stored
as a versioned structured document. A dependency-free canonical contract keeps
Convex, Zod, cards, metadata, and the Server Component renderer aligned.

The editor serializes each live block through `serializeEditorDocument`, which
strips editor-only identity (such as the BlockNote block `id`) before the
canonical projection, and accepts BlockNote's native unset table column widths
as `null`. Every enabled control must survive serialization, server validation,
and reader rendering; a round-trip conformance test drives one of each default
block through that path and fails if any block is discarded or rejected.

Body headings use H2 through H6; the separate page title is the only H1.

The editor waits for the authenticated profile and remounts on an account
change. Its `localStorage` recovery key includes the account ID and document
session. Legacy snapshots without an owner stay untouched and are never
restored automatically. The editor uses the same key for reads, writes and
removal
(`lib/draft-recovery.ts`, driven by `useDraftRecovery`). It is written while the
session is dirty (debounced, flushed on `pagehide`) and loaded back into the
form and editor during hydration with no prompt. The snapshot is cleared when
the session turns clean, so removed content never resurrects; effectively-empty
snapshots are ignored. Recovery is best effort and never blocks editing when
storage is unavailable.
In-app departures are coordinated by `AuthoringExitProvider`, which owns one
exit surface at a time and consumes the pure decisions in
`lib/authoring-exit-policy.ts`; `lib/authoring-unsaved-work.ts` decides whether
a proposal carries authored work. App-link departures for new posts and drafts
flush the latest recovery snapshot before continuing, and a failed write is
surfaced as a light reminder instead of a silent departure. Navigation intents
may carry a UI continuation, executed only after the exit policy permits the
departure. `NotificationLink` uses this path to preserve exact-target navigation
through confirmation, recovery, and save; its marked links skip generic click
capture and explicitly request the same guard. Document switches
validate the requested target through `getDraftById` /
`getPublishedPostForEditing` before clearing the current session's recovery.
Sign-out requires verified recovery deletion only when a dirty recoverable
session exists. Back/Forward cancels same-document traversals through the
Navigation API (`lib/authoring-history.ts`) and replays the remembered
destination once; browsers without it, and traversals the browser reports as
uncancelable, flush recovery synchronously instead of showing a dialog. The native
`beforeunload` warning attaches only while meaningful unsaved work or an
unresolved operation exists.
Published edits are page-local until Review and Update Post succeed. They do
not read or write recovery snapshots; stale published-edit snapshots are cleared.
A published edit can save one pending update as a draft linked to the live post
(`sourcePostId`); promotion publishes onto the same post and removes the pending
draft. Deleting the pending draft leaves the live post intact; deleting the live
post removes any pending draft.
Existing saved media remains part of the saved post while edits are in progress.
Media availability is derived from resolved URLs, not from failed claim
bookkeeping. New upload claim failures retry in the background and on focus or
renewal without falsely marking a usable image unavailable.
Loading saved content does not add an undo entry. Successful saves reset native
history when the editor still matches the submitted body, without remounting the
editor or revoking its live image URLs. Edits made during an in-flight save retain
their history. Edit/Review transitions retain history until a successful save.
`lib/heading.ts` supplies the shared recursive normalization used by paste,
hydration, serialization, and the canonical contract: H1 becomes H2, levels
above 6 become H6, and missing or non-integer levels become H2. Valid levels
are preserved, including skipped levels. Toggle headings are disabled; toggle
lists remain available. Slash entries and native formatting-toolbar choices
match the heading schema, whose default is H2. A paste repair creates no extra
undo entry. Seven Markdown hashes remain plain text under native Markdown rules.
The server binds write attempts to the original proposal before normalizing
and storing the canonical body. The reader renders matching h2-h6 elements.
No stored-data migration is included for disposable development content.

Publication goes through an explicit Review step. Header entry validates the
publication schema and is blocked while inline media is unresolved or a
recovered cover is still resolving or unavailable (`reviewReadiness.ts`); a
selected-but-unuploaded cover does not block, because submit uploads it. On
entry, `reviewSnapshot.ts` captures an immutable snapshot of the reviewed
title, serialized body, tags, cover intent, cover preview URL, and resolved
inline images. Review renders the snapshot body through
`PostBodyPreview.tsx`, a synchronous client renderer that shares
`post-body-shared.tsx` with the server renderer and highlights code through
`HighlightedCodeClient.tsx`, so the preview and the published output cannot
diverge. `PostArticleHeader.tsx` shares the reader's title, attribution, dates,
and topics with Review; preview attribution and topics are noninteractive,
and Follow, engagement, and comments remain reader-only. The cover is an
uncapped 16:9 frame on both surfaces. The authoring component locally gates
the preview identity query on resolved, authenticated Convex auth state.
Published-edit snapshots preserve `publishedAt` and capture an estimated
`updatedAt` when entering Review, rather than displaying the previous saved
edit date. The estimate mirrors the server's monotonic rule, so it never
precedes the saved publication or update timestamps. Rerenders do not advance
the estimate; returning to editing and re-entering Review captures a new
estimate. The server still owns the actual committed update timestamp, which
can differ if submission crosses a UTC day.
`WorkspacePreviewContext.tsx` lets the
authoring page suppress the sidebar and mobile Navbar during Review.
`DocumentStudio.tsx` renders a full-page preview with its dedicated
Edit/Preview/Publish-or-Update toolbar instead of the writing canvas and Post
details. Below 640px, editing and update labels shorten to Edit and Update;
shared reader/Review title, H2, and H3 sizes become 36px, 30px, and 26px.
Publishing remains behind `getReviewSubmitBlock`, which rejects an
in-flight write, a pending target switch, or a media blocker. A media failure
while Review is open shows the blocker alert and disables publishing. The
body slot stays at the same React position beneath a shared layout subtree in
editing and Review. The body editor is `hidden`/`inert` during Review, without
remounting, so its live document, history, and selection survive. The cover,
title, and details slots are not rendered in Preview. Target-transition notices
remain visible above the body in either presentation, including confirmation,
loading, and error states. Publish/Update reuse the existing attempt and save paths.
`MediaAuthoring.tsx` reports inline media status, renders image thumbnails or
audio/video glyphs, and offers replace or remove recovery. `CoverAuthoring.tsx`
owns the cover dropzone, its published-ratio preview, and the cover recovery
states above the title.

- **`lib/blocknote-contract.ts`** defines the finite `blocknote@1` projection
  for BlockNote's default text, list, checklist, toggle, code, divider, table,
  image, audio, and video blocks. It validates safe links, presentation
  tokens, tables, and storage or HTTP(S) media sources. `lib/post-content.ts`
  exposes that contract to Convex, Zod, cards, metadata, and reader rendering,
  including safe parsing, plain-text extraction, and capacity limits.

- **`app/(workspace)/create/_components/PostBodyEditor.tsx`** — the browser-only
  BlockNote editor adapter, a `"use client"` component loaded through
  `next/dynamic({ ssr: false })` from `app/(workspace)/create/page.tsx`. Uses
  BlockNote's standard Shadcn menus, keyboard behavior, formatting toolbar,
  and native media controls on desktop. The block side menu is replaced by a
  Resonance adapter (`AuthoringSideMenu.tsx`) because the Shadcn/Base UI drag
  handle opens its menu on mousedown, which made pointer-dragging unusable; the
  adapter keeps the native drag behavior and opens a click-only menu. On narrow
  or coarse-pointer layouts, `MobileEditorToolbar.tsx` replaces the floating
  formatting toolbar and side menu with a fixed bottom writing toolbar and
  bounded Insert, Format, Block actions and Colors panels that preserve the
  editor selection and follow the visual viewport above the software keyboard.
  Resonance also supplies
  safe links, storage upload and resolution, a persistent icon-based Undo/Redo
  control over the native history extension, Shiki code highlighting, hydration,
  and the canonical document projection. Its upload hook resolves every media
  URL BlockNote asks for: storage bytes through an object or server URL, and safe
  remote HTTP(S) Embed URLs pass through unchanged. It is never imported
  by Server Components, Convex, or `lib/post-content.ts`.

- **`components/web/PostBody.tsx`** — the pure Server Component renderer used
  on `/blog/[postId]`. No `"use client"`, no `dangerouslySetInnerHTML`, no
  sanitizer dependency. Calls `parsePostBody`, maps supported blocks to
  explicit semantic elements, including headings, lists, checklists, toggles,
  dividers, tables, audio, video, and code. It groups consecutive list
  items, recurses through nested children, and renders inline styles
  semantically. Links use the shared `lib/safe-link.ts` protocol validator and
  render as anchors with `rel="noopener noreferrer nofollow"` only when the
  protocol is `http:`, `https:`, or `mailto:`;
  unsafe protocols render as plain text. Unknown blocks fall back to readable
  child text or render nothing without throwing.

- **BlockNote file upload lifecycle** — `lib/use-inline-image-upload.ts` owns
  the client lifecycle while Convex owns the server-side session and claims. Each
  authenticated upload gets an owner-bound `pendingUploads` row. The hook
  uploads directly to Convex Storage, finalizes the returned storage ID, and
  keeps a session-local object URL only for the current preview. Failed
  submissions clean up only their unconsumed sessions; a 15-minute cron removes
  expired rows and finalized files. Published claims are retained as consumed
  markers so a storage ID cannot be finalized or published again.

- **Code-block highlighting** — `lib/code-languages.ts` is the canonical
  language map used by the editor and reader. The checked-in generated
  `lib/shiki/` module provides the supported grammars and GitHub light/dark
  themes. `components/web/HighlightedCode.tsx` renders server-side Shiki
  tokens as React spans with a plain-text fallback; it never injects HTML.

- **`posts.body` storage** — unchanged Convex schema. New bodies persist as
  `JSON.stringify({ format: "blocknote@1", blocks })` inside the existing
  `posts.body: string`. `saveDraft` validates the exact structured envelope
  and derived text upper bound before insertion; `publishPost` enforces the
  10–150,000 readable-code-point rule and rejects malformed structured envelopes.
  Image blocks have exact props
  (`storageId`, nonblank `altText`, optional `caption`) and no children/content.
  `saveDraft` verifies owner-bound, unexpired claims and binds each unique
  claim to the draft; `publishPost` consumes those claims in the publication
  transaction. Each deliberate author write first reserves a `writeAttempts`
  row containing the server-derived author, operation kind, target/version,
  canonical proposal fingerprint, and 24-hour expiry. The attempt-bound write
  mutations validate the exact proposal and atomically persist the post,
  upload claims, projections, counters, and scheduled effects. A completed
  successful attempt replays its stored outcome without repeating side effects;
  mismatched, expired, missing, or foreign attempts are rejected.

- **Active session media protection** — `sessionMediaClaims` records an
  owner-bound `(sessionId, storageId)` protection claim separately from the
  durable `pendingUploads` claim. Claims expire after one hour, renew no more
  than every five minutes in bounded batches when the client reports a visible
  active session, and are cleaned every 15 minutes. Released or consumed
  claims no longer protect temporary storage. Upload and post-deletion cleanup
  checks live session claims before deleting storage; session claims never
  grant upload, post, or deletion authority.

- **Detail hydration** — `getPostById` extracts unique image storage IDs in
  document order, resolves their URLs in parallel, and returns one
  `inlineImages` collection. The detail page passes that collection to
  `PostBody`; unresolved URLs are omitted rather than rendered as storage IDs.

- **Published editing** — `getPublishedPostForEditing` is authenticated and
  owner-scoped. It returns normalized editor data only for the author's
  published post. `updatePublishedPost` validates the canonical body, tags,
  and only newly introduced upload claims, then patches title, body, tags,
  cover reference, and `updatedAt` in place. It never changes `publishedAt`,
  the post ID, engagement records, bookmarks, or materialized feed rows, and
  it does not trigger engagement notifications or feed fan-out. The create route resolves
  exactly one of `new`, `draft`, or `published-edit`; a dual-target request is
  rejected rather than falling back to a new post. URL-derived target ids are
  normalized at the query boundary, so a malformed `draftId` or `editPostId`
  resolves to the unavailable state rather than a validation crash.

- **Publication timestamps** — fresh publication assigns one timestamp to both
  `publishedAt` and `updatedAt`. A published edit advances only `updatedAt`.
  Public detail pages render the publication date from `publishedAt` and a
  separate last-edited date only when `updatedAt > publishedAt`; they do not
  fall back to `createdAt`.

  The private dashboard lists owner-scoped drafts at `/dashboard/drafts` as
  My Posts-style management rows: 16:9 cover with the shared blank fallback,
  linked title, tags, Last saved date, and Resume plus Delete actions. Resuming
  opens `/create?draftId=...`, or `/create?editPostId=<sourcePostId>` for a
  pending update, which resumes the live-post editor; deleting a pending update
  removes only the draft while the source post stays. `DraftsSection` and
  `PublishedSection` each own 12-item pagination, confirmation selection,
  duplicate-submission protection, retryable errors, and focus restoration
  across asynchronous query updates; `getDrafts` resolves cover URLs per page
  item. `PublishedRow` links titles to the reader and Edit to
  `/create?editPostId=...`, while `/dashboard/published` scopes management rows
  through the current user's auth identity after authentication resolves.
  `DeletePostDialog` uses the generated Radix/shadcn AlertDialog for both
  deletion flows and calls the owner-authorized `deleteDraft` or
  `deletePublishedPost` lifecycle through its parent. Deleting a pending update
  goes through `discardPendingPostEdit` and removes only the pending draft;
  deleting a published post also removes its pending draft when one exists.
  `/dashboard/saved` and `/dashboard/liked` are separate client-gated,
  paginated pages. Saved contains bookmarks, and Liked contains the current
  user's liked posts. Each list groups relationship timestamps into collapsible
  Today, Yesterday, Previous 7 days, Previous 30 days, and Earlier sections.
  Group headings show a left chevron, label, and loaded count; collapse state is
  session-scoped per signed-in user and collection. Cards use a 3:2 cover,
  byline after the title, and tags
  under the cover at `sm` and above; phones use flat rows without tags. Each
  collection exposes only its own action (bookmark for Saved, heart for Liked).
  The deferred `/dashboard` root composes
  independent, small previews of drafts and published posts and keeps each collection's
  loading and empty state local. Analytics lives separately at `/dashboard/analytics`.
  There is no public draft preview. Paragraph-inline images and general storage garbage
  collection remain future work.

### Engagement Notifications and Destinations

`notificationEvents.ts` is the shared write boundary used by follow, post-like,
comment, and comment-like mutations. The action, notification insert, and
recipient unread-counter increment share one transaction. The writer excludes
self-actions, deduplicates live event rows, and keeps the follow allowance in
the rate-limiter component independently of notification deletion. Publishing
fans out to `feed`, not `notifications`.

`notifications.ts` owns recipient-scoped reads, transitions, and removals. The
list hydrates actor identity, published-post context, and a bounded excerpt
from the current comment. Missing/unpublished posts are filtered; missing
comments keep a history row with no excerpt. Bulk read and scoped deletion
continue with a fixed creation watermark so later arrivals remain untouched.
The two daily retention mutations use indexed, fixed-cutoff batches and update
unread counters in the deletion transaction. The actual retention windows and
interaction rules live in [Features](../FEATURES.md#notifications).

`NotificationBell` uses the shared shadcn/Radix Sheet and renders
`NotificationsList` inside its own scrolling region. The same list serves the
full page. Opening or dismissing the drawer preserves the underlying page;
shared pending-deletion state owns each Undo callback so the toast and an
in-drawer recovery row use the same lifecycle across list remounts. The global
Sonner toast retains the deletion timer when the drawer closes. The shared
list-focus hook excludes controls hidden by responsive layouts or ancestors.
Collection group headings are also excluded from fallback and replacement
selection, so pagination and removal keep focus on the Load more control or the
last surviving card rather than jumping to a group heading.
Destination links use normal Next routing while the drawer closes. There is
no frozen DOM copy or custom body-scroll compensation. `NotificationLink`
preserves native modifier clicks and authoring-exit guards, prefetches on
intent, and delegates delayed status feedback to
`lib/notification-navigation.ts`. The focused conversation route supplies the
selected comment in its server render instead of opening article top and
searching through client pagination. `CommentDestination` reconciles live data after auth resolution. The public
layout focuses the available selected comment after drawer removal without
scroll; it does not move focus to content that appears later.
The full article retains support for existing comment hashes.

### Username Ownership and the 90-Day Allowance

A username has a **styled** spelling for display and a **canonical** lowercase
lookup key. `lib/username.ts` owns the shared spelling rules (3-30 English
letters, digits, and single underscores with at least one letter), the small
exact-match reserved list, and the `/u/<lowercase>` path builder. The editor and
the backend both normalize through it, so a client cannot supply its own
styled/canonical pair.

`users` gains optional `username` (styled), `usernameLower` (canonical), and
`usernameRevision` (independent editor revision); existing records stay valid
with the fields absent. The `usernameClaims` table holds one row per
canonical spelling with `by_usernameLower` for lookups and `by_ownerUserId` for
bounded owner cleanup and a future private previous-name list. A present
`ownerUserId` identifies the owner. Registered claims are permanent. An absent
owner means a deleted account's name is permanently blocked, never free.

`convex/usernameModel.ts` performs the transactional write shared by the public
mutation: validate and normalize, read the authenticated profile and check the
expected revision, read the target claim, classify the operation, and for a new
deliberate claim consume one token from `convex/rateLimiter.ts` before inserting
the claim and updating the current selection. The indexed check, token
consumption, claim insert, and selection patch commit in one Convex mutation; a
failure aborts all of them. The rate limiter is a one-token bucket
(`newUsernameClaim`) at one token per 90 elapsed days with `applyUpdates:
"transactionally"`, mounted in `convex/convex.config.ts`. Ownership and
classification stay in Resonance; the component supplies only the allowance.

Unchanged saves, exact saved-target retries, capitalization-only edits, and
switches to an owned previous name neither consume nor reset the allowance.
`convex/usernames.ts` exposes the authenticated `claimUsername` mutation and the
minimal public `checkUsernameAvailability` query, and keeps `retireAccount` as
an internal mutation. `convex/auth.ts` wires the Better Auth user-deletion
trigger to that internal retirement, which removes the live profile first, strips
owner associations from claims in bounded batches, and resets only that
account's allowance after the last batch. The dedicated `UsernameEditor.tsx` on
`/profile/edit` owns its draft, debounced availability check, confirmation
dialog, and save, so the page-header Save never submits a username.

### Username Addresses and Resolution

The public profile route moved from the account-ID segment to
`app/(public)/(site)/u/[username]/`. `convex/usernames.ts` exposes `resolveUsername`,
which classifies a requested spelling as `profile` (render the canonical
lowercase address), `redirect` (an owned non-canonical spelling: styled,
uppercase, or a previous name, each redirected to the current lowercase
address), or `notFound` (invalid input, an absent or ownerless claim, or a
missing owner profile). The route page renders the profile only on `profile`,
issues a temporary redirect on `redirect`, and calls `next/navigation`
`notFound()` on `notFound`; a route-scoped `not-found.tsx` shares the 404
presentation with the missing-profile path. `resolveUsername` performs no
wall-clock reads; time appears only in test fixtures.

Composed pages resolve each author's current username once per page, not per
row. `convex/usernameModel.ts` provides `usernamesForOwners`, which deduplicates
the distinct owner set, bounds the lookup to `MAX_USERNAME_LOOKUP` (50), and
drops owners with no current username; `usernameForOwner` covers the single
author case. Discover, comments, notifications, posts, feed, likes, and
bookmarks resolve usernames inside their page-composing handlers and emit
`authorUsername` (or `actorUsername` for notifications) on each row. Page sizes
stay at or below 20, so the 50-owner bound is comfortably satisfied.
`notifications.ts` reuses its existing deduplicated actor map rather than a
second lookup pass. `lib/username.ts`'s `buildProfilePath` produces the
lowercase canonical address for every generated author link; authors without a
username render a plain label with no account-ID fallback.

### Account Provisioning and the One-Time Welcome

`convex/auth.ts` configures Better Auth user `onCreate`/`onDelete` triggers that
run in the same transaction as the account write, rather than depending on a
browser callback. `onCreate` calls `internal.usernames.provisionAccount`, which
converges the account through `ensureAppProfile` in
`convex/accountProvisioning.ts` and then `ensureUsername` in
`convex/usernameModel.ts`; `onDelete` retires the account's names (see the
ownership section above). Every signup, whether email/password, Google, or
GitHub, therefore has an app profile and one generated `Reso_` + 10-character
username as soon as account creation survives. Generation never consumes the
90-day new-name allowance, is idempotent for an account that already has a name,
and bounds collision retries to eight inside the transaction; exhaustion fails
account creation instead of retrying forever. `users.syncUser` converges
pre-existing accounts through the same idempotent helper, and
`components/web/AuthSync.tsx` surfaces a recoverable retry banner rather than
suppressing sync errors.

The one-time welcome is a dashboard-scoped popup
(`components/web/WelcomeDialog.tsx`, mounted by `DashboardOverview`). It shows
only a welcome message; dismissal is persisted on the account as
`users.welcomeDismissedAt` through `convex/welcome.ts` (`getWelcomeState` reads
the live state and current username, `dismissWelcome` records the first
dismissal). The popup is built on the app's accessible `Dialog` primitive, so
focus is trapped, the background is inert, and focus is restored on close; it
closes via the x, Escape, or an outside click, with no timer. Signup lands on
`/dashboard` for email/password and both OAuth callbacks; login keeps its
validated return destination.

### Analytics Foundation

`postViews` stores one durable `(postId, viewerKey)` row per signed-in reader.
`recordView` accepts only a published post ID, derives the viewer from Better
Auth, and creates the view row, increments `posts.uniqueViewCount`, and updates
the post author's `authorAnalytics.uniqueViews` in one transaction. The
non-visual `PostViewTracker` mounts only on a successfully rendered published
post detail page and never exposes a public view count.

`authorAnalytics` stores bounded per-author `uniqueViews` and `likesReceived`
totals. `toggleLike` changes the post author total in its existing transaction.
`followerGrowthDays` stores one UTC-day bucket per author; `toggleFollow`
increments it only when creating a new follow. The private `analytics.getSummary`
query derives the caller's author identity, reads its totals and at most 30
daily buckets, and returns current follower count with a dense chronological
30-day series, zero-filling missing UTC days. The dashboard presents those
values as four private summary cards and a presentation-only bar chart; the
new-follower card derives its value from the same series passed to the chart.

- **Card vs. detail boundary** — post cards and Open Graph / Twitter
  metadata use `extractPlainText` for safe excerpts so serialized JSON never
  leaks into card text; only `/blog/[postId]` renders the full body through
  `PostBody`. The same parsed text feeds `truncateForDescription` for
  metadata.

---

## Auth Flow

Better Auth runs inside Convex, not in the Next.js server. User and session records
live in the same Convex database as your app data. No separate auth DB.

### How the pieces wire together

```
┌────────────────────────────────────────────────────────────────┐
│                        CONVEX BACKEND                          │
│                                                                │
│  convex/auth.ts          Creates the Better Auth instance.     │
│    └─ betterAuth()       Uses Convex DB adapter.               │
│                          Reads SITE_URL from Convex env.       │
│                                                                │
│  convex/auth.config.ts   Registers Better Auth as the          │
│                          Convex auth provider.                 │
│                                                                │
│  convex/http.ts          Mounts Better Auth HTTP routes        │
│    └─ registerRoutes()   (sign-in, sign-up, session)           │
│                          served at NEXT_PUBLIC_CONVEX_SITE_URL │
└────────────────────────────────────────────────────────────────┘
         ▲ HTTP calls (sign-in / sign-up / session)
         │
┌───────────────────────────────────────────────────────────────┐
│                       NEXT.JS SERVER                          │
│                                                               │
│  lib/auth-server.ts      Server-side helpers from             │
│    convexBetterAuthNextJs()  convexBetterAuthNextJs():        │
│    ├─ handler            → used in app/api/ route handler     │
│    ├─ preloadAuthQuery   → preload queries with auth token    │
│    ├─ isAuthenticated    → boolean check in Server Components │
│    ├─ getToken           → raw token for SSR data fetching    │
│    └─ fetchAuthQuery/    → authenticated server-side fetches  │
│       Mutation/Action                                         │
└───────────────────────────────────────────────────────────────┘
         ▲ session reads
         │
┌─────────────────────────────────────────────────────────────────┐
│                         BROWSER                                 │
│                                                                 │
│  lib/auth-client.ts      authClient from better-auth/react      │
│    └─ convexClient()     with the convexClient plugin.          │
│                          Used for signIn / signUp / signOut.    │
│                                                                 │
│  ConvexClientProvider    Wraps the app in                       │
│    └─ ConvexBetterAuth   ConvexBetterAuthProvider bridges       │
│       Provider           the real-time Convex client with       │
│                          the Better Auth session.               │
│                          Needs NEXT_PUBLIC_CONVEX_URL.          │
│                                                                 │
│  Navbar                  Reads auth state via                   │
│    └─ useConvexAuth()    useConvexAuth(). Reactive,             │
│                          sourced from Convex (not authClient)   │
└─────────────────────────────────────────────────────────────────┘
```

### Sign-up / sign-in sequence

```
Browser                 Next.js              Convex HTTP
  │                        │                     │
  │── authClient.signIn ──>│                     │
  │   (lib/auth-client.ts) │                     │
  │                        │── POST /auth/... ──>│
  │                        │                     │── Better Auth handler
  │                        │                     │   writes session to
  │                        │                     │   Convex DB
  │                        │<── session token ───│
  │<── session token ──────│                     │
  │                        │                     │
  │  ConvexBetterAuthProvider picks up token     │
  │  and attaches it to all subsequent Convex    │
  │  queries / mutations automatically           │
```

Auth supports email + password and OAuth (Google and GitHub). Email
verification is disabled. For OAuth sign-ins, `convex/auth.ts` maps provider
profile fields (Google `picture`, GitHub `avatar_url`) onto the Better Auth
user so avatars display immediately. The same `convex/auth.ts` client registers
user `onCreate`/`onDelete` triggers that run inside the account write: creation
provisions the app profile and its generated username, and deletion retires the
account's names. `AuthSync` then converges legacy accounts and refreshes
existing profiles through `users.syncUser`, creating a missing record from the
provider display name and keeping email/avatar fields synchronized; display
names remain author-owned and are not overwritten by provider sync. See
[Account Provisioning and the One-Time Welcome](#account-provisioning-and-the-one-time-welcome).

Sessions use Better Auth's session store with a hard 30-day absolute expiry.
`disableSessionRefresh` prevents activity from extending it, so a session cannot
live indefinitely. The auth pages use a full-height responsive layout; phones
drop the card shell and use the available width, while `sm` and above keep the
card. Password fields use `PasswordInput` for an accessible show/hide control.
Sign-out requests from the account menu, mobile drawer, and Settings route
through `AuthoringExitProvider`: without a registered editor it shows a light
confirmation, and unsaved editor work keeps the strong save/discard flow.

---

## Data Flow

Two distinct rendering patterns are used depending on what the page needs.

```
┌──────────────────────────────────────────────────────────────────┐
│  PATTERN A: Server Component (public Blog route)                  │
│                                                                  │
│  Next.js Server                        Convex                    │
│      │                                     │                     │
│      │  Normalizes q/tag/sort and renders Discover shell           │
│      │                                     │                     │
│      │── client usePaginatedQuery ─────────>│                     │
│      │   api.discover.getDiscoverPosts     │── reads projection    │
│      │   or api.discover.getTopicPosts     │   indexes, hydrates   │
│      │<── bounded result pages ────────────│   summaries/URLs      │
│      │                                     │                     │
│      │  Search/Latest/Topic results remain reactive and paginated. │
│      │  Result and Topic areas have local loading/state boundaries.  │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  PATTERN B: Client Component  (app/(workspace)/create/page.tsx)  │
│                                                                  │
│  Browser (React)                       Convex                    │
│      │                                    │                      │
│      │  React Hook Form + Zod             │                      │
│      │  validates input                   │                      │
│      │                                    │                      │
│      │── useMutation(api.posts.saveDraft) │                      │
│      │── useMutation(api.posts.publishPost) ────────────────>│   │
│      │── useMutation(api.posts.updatePublishedPost) ────────>│   │
│      │                                    │── safeGetAuthUser()  │
│      │                                    │   throws if unauthed │
│      │                                    │── saves draft        │
│      │                                    │── publishes explicitly│
│      │<── result ─────────────────────────│                      │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  PATTERN C: Client-side (comments)  (blog/[postId]/page.tsx)     │
│                                                                  │
│  Next.js Server                                                  │
│      │                                                            │
│      │  Renders <CommentSection> with initialTotalCount           │
│      │  (no server data fetch for comments)                        │
│      │                                                            │
│  Browser (React)                       Convex                    │
│      │                                    │                      │
│      │── usePaginatedQuery(api.comments   │                      │
│      │     .getCommentsByPostId) ─────────>│── reads comments     │
│      │<── PaginationResult ─────────────── │   table (paged)      │
│      │                                    │                      │
│      │  CommentComposer submits replies   │                      │
│      │── useMutation(api.comments         │                      │
│      │     .createComment) ─────────────>│── writes to comments │
│      │<── new comment ID ─────────────────│   (auth required)    │
│      │                                    │                      │
│      │── loadMore(numItems) ─────────────>│── next page          │
└──────────────────────────────────────────────────────────────────┘
```

The private reader feed uses the same client-gated route pattern as the reading
list and notifications, but keeps its own manual cursor state. `FeedContent`
computes one `asOf` timestamp on mount, requests exactly 20 rows with
`maximumRowsRead: 20`, and reuses that cutoff while loading more pages. The
server query reads the materialized feed globally by `(userId, createdAt,
insertedAt, postId)`, hydrates posts, and omits missing or duplicate posts.

**When to use which:**

- Server Component + `fetchQuery` → read-only pages, good for SEO, no client JS needed.
- Client Component + `useMutation`/`useQuery` → anything that writes data or needs
  real-time reactivity.
- Client-side + `usePaginatedQuery` → data that needs pagination and real-time updates
  (e.g. a comment list with "Load More" and a reply form).

---

## Key Decisions

### 1. Why Convex?

Real-time subscriptions out of the box, TypeScript-first schema, and fully serverless.
No separate API server to maintain. Queries and mutations are just TypeScript functions.
The schema in `convex/schema.ts` is the single source of truth for the DB shape.

### 2. Why Better Auth instead of Clerk or Auth.js?

- **Cost:** Open-source and self-hosted. No per-MAU pricing.
- **Integration:** `@convex-dev/better-auth` is the official package, so user/session
  data lives directly in Convex. No second database or third-party service.
- **Control:** You own the auth logic. Adding providers or custom flows means editing
  your own code, not reading someone else's dashboard docs.

### 3. Why does Better Auth run on Convex instead of Next.js?

If it ran in Next.js, sessions and user records would need their own database. By
running Better Auth inside Convex functions (via `convex/auth.ts` and `convex/http.ts`),
everything (posts, users, sessions) lives in one place. Fewer moving parts.

### 4. Why separate route layouts?

Marketing Home and reader routes share a persistent public `SiteShell` and
select marketing and compact footer variants in child layouts. Public pathname
changes focus a destination or main fallback; query and fragment changes retain
their own focus behavior. The public Navbar exposes Home and Blog for visitors.
Signed-in readers get a Dashboard action, while the public brand opens the Blog.
The workspace brand opens the Dashboard. The workspace sidebar and drawer divide
Blog out of Reading with an external marker and no visible section label; Feed,
Saved, and Liked remain reading destinations.
`(workspace)` owns
Create and Dashboard under `WorkspaceShell`, which supplies the authenticated
workspace sidebar at 768px and above and the workspace-variant Navbar below
768px, without a site Footer. `AppNavigation` in `MobileNavMenu.tsx` supplies
surface-aware drawer and sidebar content; `WorkspacePreviewContext.tsx`
suppresses both navigation surfaces while Review owns the page.
The shell measures the mobile Navbar wrapper with `ResizeObserver` and exposes
`--workspace-navbar-height` to the editing toolbar. The toolbar uses that sticky
offset below 768px and resets to zero on desktop; the Preview toolbar also uses
zero because the Navbar is absent. The measured offset follows navbar size and
breakpoint changes rather than relying on a fixed height.
Profile editing and Settings live in the authenticated `(workspace)` shell, with
Profile owning public identity and Settings owning Appearance and Account.
Auth pages remain distraction-free, full-screen forms. Route groups express
these shells structurally; temporary Review chrome is controlled inside the
workspace shell. Main content inside the site, workspace and auth shells is
wrapped by `PageEntry`, a client boundary keyed on pathname. Pages use a 450ms
fade and short rise; Create uses a stationary fade and Marketing keeps its own
entrance animations. Reduced motion removes the effect. Navigation and auth
chrome sit outside the boundary, and query or hash changes do not replay it.

### 5. Why the mixed Server / Client Component rendering strategy?

- `/blog` is read-only and benefits from server-side rendering for SEO and fast initial
  load. `fetchQuery` runs at request time. No client JS required to see the content.
- `/create` needs React Hook Form state and fires a Convex mutation directly from the
  browser. It has to be a Client Component.

The rule of thumb: default to Server Components; drop to Client Components only when
you need interactivity, browser APIs, or real-time Convex hooks.

### 6. Why load comments client-side instead of server-rendering them?

The post page server-renders the post itself (SEO + fast first paint) but
deliberately does **not** fetch comments on the server. The page only passes
the denormalized `post.commentCount` to `<CommentSection>` as
`initialTotalCount`, and the client component takes it from there:
`usePaginatedQuery(api.comments.getCommentsByPostId)` for the "Load More"
list of thread roots. Each root's replies use a separate bounded paginated
query. Replies are submitted by the shared `<CommentComposer>`, which owns
`useMutation(api.comments.createComment)` and React Hook Form + Zod
validation. Trade-off: comments appear a beat after
the post content, but the list is live — new comments from other readers
show up without a refresh, and pagination state stays entirely on the
client. Comments are below the fold and not SEO-critical, so the extra
server round-trip would buy little.

The focused conversation route is an exception: the selected comment is the
primary content, so `fetchAuthQuery(comments.getCommentDestination)` resolves
before the route renders. The query normalizes untrusted route IDs, checks the
post is published and the comment belongs to it. It returns the target, its
thread root when applicable, and a bounded window around the target. The
focused view can subscribe to additional bounded windows on either side. It
does not fetch the article body or walk earlier pagination batches.
The client skips its viewer-aware subscription while auth resolves and uses
server data until the first live result (including a deletion `null`) arrives.
Replies record both their root and their direct target; absent root IDs identify
legacy top-level comments. The visible post and root reply counts update with
the source writes. Deletion clears the body immediately and keeps an anonymous
placeholder while visible descendants need context; indexed, scheduled batches
remove likes and notifications and adjust unread counts. Identity is resolved
from current user profiles. A per-user token bucket limits root and reply writes
to a burst of five and replenishes five per minute.
Ordering keys and the staged backfill for existing deployments are described in
[the comment ordering migration](COMMENT_ORDER_MIGRATION.md).

### 7. Why use `react.cache()` for `generateMetadata` + the page?

Next.js renders a Server Component twice per request: once for `generateMetadata`
and once for the page body. Calling `fetchQuery` directly in both means two round
trips to Convex and the risk that the two reads see different states. We wrap the
fetch in a module-level `cache(async (userId) => fetchQuery(...))` and call that
helper from both `generateMetadata` and the page. React dedupes the calls within
the same request, so both phases share a single Convex read. The same pattern is
used for any Server Component where metadata and body need the same data.

### 8. Why hoist author lookups out of paginated maps?

In `getPostsByAuthorId` the author is the same for every post in the page, so we
`ctx.db.query("users")...unique()` **once** before `Promise.all(result.page.map(...))`,
then read the cached `user` value inside the map. Doing it inside the map would
issue one user lookup per post. The image URL still has to be resolved per post
because each `imageStorageId` is unique — that one stays in the map.

### 9. Why separate surface cards?

Blog uses `BlogPostCard`, the feed uses `FeedPostCard`, the author pages use
`AuthorPostCard`, and Saved and Liked use `CollectionPostCard`. The collection
card composes `PostCardCover`, `PostAuthorLine`, and `PostTags` for the cover,
byline, and tags that match the other surfaces. The landing no longer uses a
post card; its Showcase is authored preview content. Each surface
has a different density, pagination model, and action set, so shared primitives
and data contracts provide consistency without forcing every surface into one
visual card.

### 10. Why a single-row `stats` table for the total post count?

Convex has no built-in count operation, and `.collect().length` loads every
post into memory. The published counter is kept in a single `stats` row so a
total can be read in O(1); `publishPost` increments it in the same transaction
and `posts.countPosts` reads that row. The Blog hero shows that total; the
landing no longer renders a stats section. Writes are where we pay; reads stay
cheap.

### 11. Why is `likes` a separate table instead of an array on posts?

An unbounded `likedBy` array would grow the post document toward Convex's
1 MB document limit and bloat every read that doesn't need like data. A
separate `likes` table stores one row per user per post. Its
`by_postId_and_userId` index supports "did this user like this post?" checks,
while `by_userId_and_createdAt` supports descending, user-scoped pagination for
the private liked-post collection. The hot-path count is denormalized onto
`posts.likeCount`, kept in sync by `toggleLike`, so cards and detail pages
render counts without touching the `likes` table.

### 12. Why a shared `LikeToggle` primitive?

Post and comment like buttons share the same UX — auth-gated redirect,
in-flight transition state, optimistic local count synced from
server-rendered props without a `useEffect`, and success/error toasts —
differing only in the mutation reference, the argument name (`postId`
vs `commentId`), and the label/toast strings. `LikeToggle` owns the
shared behavior; each wrapper (`LikeButton`, `CommentLikeButton`) owns
its `useMutation` call and passes an already-bound `onToggle` callback
so the mutation arg name stays type-safe. This keeps the two buttons
visually and behaviorally consistent, avoids ~60 lines of duplication,
and gives future bookmark-style toggles (1.5) a ready seam. The
`commentLikes` table mirrors `likes` (decision #11): separate table, no
unbounded array, denormalized `comment.likeCount` kept in sync by
`toggleCommentLike`.

### 13. Why `follows` has two indexes, and why counts ride reactivity (not the mutation return)

Phase 1.4 Follows mirrors `likes` (separate `follows` table, idempotent
`toggleFollow` mutation, denormalized `followerCount` / `followingCount`
on `users` patched in the same transaction) but diverges on two points a
future agent needs to know:

- **`by_followerId_and_followingId` shipped in 1.4; `by_followingId`
  shipped in 1.6.** The second index was deliberately deferred from 1.4
  (no follower-list UI or fan-out code needed it yet). The `follows`
  table started empty in 1.4 but accumulated real rows between 1.4 and
  1.6 ship. Phase 1.6 added `by_followingId` — ordered
  `(followingId, createdAt)` — originally for publication-notification fan-out.
  That writer has been replaced by direct engagement notifications; the reader
  feed now uses this index for its ordered follower scan. The table was small
  enough to activate synchronously; a larger dataset would
  require an operational rollout before changing the index. Any future follower-list
  route reuses the same index (prefix scan on `followingId`).

- **The count bump rides Convex reactivity, not the mutation return.**
  `toggleFollow` returns only `{ following: boolean }`. The displayed
  counts come from `ProfileStats` subscribing to the bounded
  `getFollowCounts` query, which reads the denormalized counters off
  the same `users` doc the mutation just patched. Convex reactivity
  bumps the displayed count the instant the transaction commits. This
  keeps `FollowButton` self-contained (owns only its label) and
  `ProfileStats` authoritative (one source of truth — no
  optimistic/reconcile drift). Crucially, `getFollowCounts` is a
  separate query from `getUserProfile`, whose published count is maintained
  transactionally and read directly from `users`. **Any future count-type stat
  on the profile header extends `getFollowCounts`, never subscribes
  `ProfileStats` to `getUserProfile`.**

The durable rationale for 1.5 / 1.6 / 1.7 is captured above; the original
working-design artifacts were local, untracked specs that are no longer
retained.

### 14. Why bookmarks use server hydration plus a client subscription

Phase 1.5 Bookmarks mirrors `likes` (separate `bookmarks` table,
idempotent `toggleBookmark` mutation, one row per user per post) but
diverges on how the button knows its initial state. `LikeButton` and
`CommentLikeButton` receive their initial `isLiked` state from the
server-rendered post cards/`CommentCard` props, which are hydrated by the
page-level queries (`getPosts`, `getPostById`, `getCommentsByPostId`).

`BookmarkButton` instead subscribes client-side to
`bookmarks.isBookmarked({ postId })`, mirroring `FollowButton`.

The moved marketing and reader pages use `fetchAuthQuery` for viewer-aware
server reads, which supplies `BookmarkButton` with the correct initial
`isBookmarked` state. The client-side subscription remains necessary to
reconcile private bookmark changes after browser authentication resolves.

`/dashboard/saved` and `/dashboard/liked` use the authenticated `WorkspaceShell`;
each list gates its paginated query while authentication resolves, then
redirects anonymous visitors. The bookmark query is private and reactive. The
gate skips the browser query while authentication resolves or is anonymous; it
does not replace the server-side `fetchAuthQuery` used for initial page data.
Collection relationship timestamps are grouped on the client into rolling local
time buckets. The card display does not include a per-post timestamp.

This decision does not introduce a `bookmarksCount` counter on `users` or
`posts` (bookmarks are private), and it does not add a `by_postId` index
(the only prefix scan is "this user's bookmarks").

The durable rationale is captured above; the original working-design
artifact was a local, untracked spec that is no longer retained.

### 15. Why the reader feed is a 30-day materialized view

Phase 1.7 needs one newest-first stream across all authors a reader follows.
Walking each followed author's posts at read time would require a merge across
unbounded author histories and would not provide a single efficient Convex
cursor. The `feed` table is therefore a bounded materialized view, not the
source of truth for author history. Each row stores `userId`, `postId`,
`authorId`, `followId`, `createdAt`, and `insertedAt`.

The feed uses three indexes with exact field order:

- `by_userId_and_createdAt_and_insertedAt_and_postId` for the global descending
  reader page;
- `by_userId_and_postId` for idempotent insertion and hydration deduplication;
- `by_userId_and_authorId_and_followId_and_createdAt` for isolated unfollow
  deletion.

New posts fan out to current followers in bounded scheduler batches. Following
starts a bounded backfill from the
`posts.by_authorId_and_status_and_publishedAt` index,
while unfollowing deletes only rows
for the exact follow-row generation. A daily cron removes expired or dangling
rows. These maintenance operations are intentionally eventually consistent:
the source post/follow write remains committed if a maintenance subtransaction
fails, and the caller schedules a bounded retry or continuation.

The public `getFeed` query derives the reader identity from auth, excludes rows
outside the 30-day window or newer than the client-supplied fixed `asOf`, and
rejects page contracts other than 20 requested and maximum rows. The client
gates the route with `useConvexAuth`; it does not server-render private feed
data because the existing server `fetchQuery` path is unauthenticated.

---

## Environment Variables

| Variable                      | Where it lives            | Used by                                                                                   |
| ----------------------------- | ------------------------- | ----------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CONVEX_URL`      | Next.js `.env.local`      | `ConvexClientProvider`: WebSocket URL                                                     |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | Next.js `.env.local`      | Points browser auth calls at Convex HTTP                                                  |
| `BETTER_AUTH_SECRET`          | Convex dashboard env vars | Better Auth session encryption (32+ chars)                                                |
| `NEXT_PUBLIC_SITE_URL`        | Next.js `.env.local`      | `metadataBase` / absolute OG image URLs                                                   |
| `SITE_URL`                    | Convex dashboard env vars | `convex/auth.ts`: Better Auth base URL                                                    |
| `AUTH_TRUSTED_ORIGINS`        | Convex dashboard env vars | Optional comma-separated additional exact auth origins, such as a development LAN address |

`NEXT_PUBLIC_*` variables are exposed to the browser bundle. `SITE_URL` and
`BETTER_AUTH_SECRET` stay server-side inside Convex.
