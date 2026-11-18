# Release review

Human acceptance for a release candidate. This is not a PR review, an automated
check gate, or a WCAG conformance claim. [Features acceptance](../FEATURES.md#acceptance)
summarizes capability status; evidence documents own detailed results, and
[known limitations](KNOWN_LIMITATIONS.md) owns accepted gaps.

A release candidate is cleared only when a recorded review covers its revision
and every `Verify` item passed, or the maintainer accepted a gap explicitly and
recorded it in [known limitations](KNOWN_LIMITATIONS.md).

## When to run

- Before the release PR handoff, on the exact candidate revision.
- Again after any change that affects a release-critical journey. A run covers
  only the revision it names. A later change to code, schema, configuration, or
  release-facing content invalidates it; a documentation-only commit that
  records the run does not.
- Automated checks are separate. The full command sequence belongs to the
  [PR workflow](PR_CHECKLIST.md) and the release PR; this pass does not repeat
  them.

## Before starting

- Check out the release candidate and record `git rev-parse HEAD`.
- Run `pnpm install`, then `pnpm dev` against the development Convex deployment
  described in the [README](../README.md#getting-started). Set
  `DASHBOARD_FEATURED_ARTICLES` when the candidate ships curated Dashboard
  picks.
- Use Chromium at 1280px and 375px, in light and dark themes.
- Use three identities: signed out, an author account, and a second reader
  account that can follow, like, and comment on the author's post.
- Create disposable content only: one draft that becomes the published post.
  The post needs a cover and one inline image. Delete it during the pass. Never
  modify pre-existing content. The development deployment already retains the
  disposable fixture accounts listed in
  [known limitations](KNOWN_LIMITATIONS.md#author-page-and-catalogue).
- Keep the browser console open and note uncaught errors.
- Development-server loading skeletons on repeated workspace navigation are a
  recorded limitation, not a failure. Report only persistent loading or errors;
  see [engineering limits](KNOWN_LIMITATIONS.md#engineering-and-verification).

## How to read the checklist

Run the sections in the order that lets the fixtures exist: create and publish
the post first (`WS-01` to `WS-04`), run the signed-out and reader checks
against it, then update and delete it (`WS-05` and `WS-06`). Cross-cutting
checks fold into each section. The section order below is organizational, not a
required execution order.

- The checklist rows are the `Verify` set. Exercise each item in this run and
  record `Pass` only from observed behavior.
- The [covered by existing evidence](#covered-by-existing-evidence) section is
  the `Evidence` set: confirm the linked record applies and move on; do not
  re-run it.
- If a `Verify` item fails, record the ID, the observable failure, and a
  screenshot or console note. Readiness is not claimed until it is fixed and
  retested or the maintainer accepts a gap. A new accepted gap needs an entry in
  [known limitations](KNOWN_LIMITATIONS.md).

## Checklist

Every row below is a `Verify` item.

### Signed out

| ID    | Check                                                                                                                                                                                                                                                                                            | Reference                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| SO-01 | `/` shows the hero, the selectable Draft/Review/Published showcase, four capabilities, and the closing call to action. The call to action opens the sign-up route.                                                                                                                               | [Landing evidence](LANDING_EVIDENCE.md); [landing limits](KNOWN_LIMITATIONS.md#landing)                                                 |
| SO-02 | `/blog` shows the published total, All posts, search, and Topics. One search and one topic return matching rows with cover, title, author, date, tags, like count, Save, and Read. Load more appends and announces status when another page exists; otherwise the list ends without the control. | [Journey 1](ACCESSIBILITY.md#journey-1-discover-and-read); [feed and Blog cards](ACCESSIBILITY.md#feed-and-blog-cards-2026-10-30)       |
| SO-03 | A published article renders its cover, title, byline, dates, tags, body, and inline media. Signed-out Like and Save lead to sign-in and return to the article. The comment count opens its conversation.                                                                                         | [Journey 1](ACCESSIBILITY.md#journey-1-discover-and-read); [typography](ACCESSIBILITY.md#typography-system-2026-11-06)                  |
| SO-04 | `/u/<username>` shows identity, follower counts, selected articles, and the catalogue link. Signed-out Follow leads to sign-in and returns to the profile.                                                                                                                                       | [Author page results](AUTHOR_PROFILE_VERIFICATION.md#results); [Journey 7](ACCESSIBILITY.md#journey-7-public-author-page-and-catalogue) |
| SO-05 | `/auth/login` and `/auth/sign-up` validate invalid input, toggle password visibility, and sign in the reader. A signed-out `/dashboard` visit redirects to authentication. OAuth handoff is not part of this pass.                                                                               | [Journey 2](ACCESSIBILITY.md#journey-2-engage); [Journey 5](ACCESSIBILITY.md#journey-5-navigate-and-account)                            |

### Signed-in reader

| ID    | Check                                                                                                                                                                                                                                    | Reference                                                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| RD-01 | `/dashboard` shows New Post, search, Hot topics, and any configured curated carousel. Latest draft, unread reply, and latest saved links appear when the account has them.                                                               | [Dashboard evidence](DASHBOARD_EVIDENCE.md)                                                                                    |
| RD-02 | `/dashboard/feed` lists posts from followed authors, and `/feed` redirects there. An account with no follows sees the empty state linking to Blog.                                                                                       | [Journey 2](ACCESSIBILITY.md#journey-2-engage)                                                                                 |
| RD-03 | Like, Save, and Follow toggle their labels, counts, and pressed state, and persist after a reload. Removing a like or save is reflected in the collections.                                                                              | [Journey 2](ACCESSIBILITY.md#journey-2-engage)                                                                                 |
| RD-04 | The conversation at `/blog/<post>/comments` accepts a top-level comment and a reply. The author can edit and delete an own message. A comment notification link opens the focused conversation. Copy link is not required on local HTTP. | [Comment evidence](COMMENT_CONVERSATIONS_EVIDENCE.md); [Journey 2](ACCESSIBILITY.md#journey-2-engage)                          |
| RD-05 | Actions from the second account update the bell badge. The drawer opens, links navigate, a visited row marks read, and Mark all as read clears the badge. Detailed undo and retention behavior is not re-run.                            | [Notifications evidence](NOTIFICATIONS_EVIDENCE.md#current-revision-summary)                                                   |
| RD-06 | Saved and Liked show time groups, collapsible headers, one collection action per row, and the empty state. Removing the action removes the row.                                                                                          | [Journey 2](ACCESSIBILITY.md#journey-2-engage); [card primitives](ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31) |
| RD-07 | `/profile/edit` saves identity fields and a selected-work order. `/settings` switches Appearance and shows Account controls. Sign out confirms, and signing back in restores the session.                                                | [Journey 5](ACCESSIBILITY.md#journey-5-navigate-and-account); [shared layout](SHARED_LAYOUT_EVIDENCE.md)                       |

### Workspace

| ID    | Check                                                                                                                                                                                                                                                           | Reference                                                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| WS-01 | `/create` focuses the title. A new post accepts a title, body with a heading and list, tags, and an inline image. Save draft succeeds without a cover.                                                                                                          | [Journey 3](ACCESSIBILITY.md#journey-3-author)                                                              |
| WS-02 | `/dashboard/drafts` shows the saved draft with title, blank cover fallback, tags, date, and Resume/Delete actions. Resume hydrates the editor and keeps the writing for Review.                                                                                 | [Journey 4](ACCESSIBILITY.md#journey-4-manage)                                                              |
| WS-03 | Review shows a frozen title, body, tags, and cover with noninteractive author and topic links. Back keeps the writing and selection. Without a cover, Review shows the placeholder and Publish is blocked; Add cover returns to editing and enables publishing. | [Authoring and Review](../FEATURES.md#authoring-and-review); [Journey 3](ACCESSIBILITY.md#journey-3-author) |
| WS-04 | Publishing with a valid cover succeeds, opens the Blog, and makes the post readable. The post appears in My Posts.                                                                                                                                              | [Journey 3](ACCESSIBILITY.md#journey-3-author)                                                              |
| WS-05 | Editing the published post changes the reader content and shows an update date. The post keeps its ID, like count, and comments.                                                                                                                                | [Journey 3](ACCESSIBILITY.md#journey-3-author); [Drafts and publishing](../FEATURES.md#drafts--publishing)  |
| WS-06 | My Posts shows dates, tags, and read-only counts. Deleting the disposable post confirms irreversibly, removes it, and restores focus to a neighboring row or the empty state.                                                                                   | [Journey 4](ACCESSIBILITY.md#journey-4-manage)                                                              |
| WS-07 | `/dashboard/analytics` shows Unique Readers, Likes Received, Current Followers, the 30-day New Followers card, and the follower chart, labeled as unique-reader scope.                                                                                          | [Journey 4](ACCESSIBILITY.md#journey-4-manage); [visual system](VISUAL_SYSTEM_EVIDENCE.md)                  |

### Cross-cutting

| ID   | Check                                                                                                                                                                                                                                                          | Reference                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| X-01 | Repeat the landing, Blog, article, Dashboard, and Review surfaces in dark theme. Text, controls, focus, covers, and media stay legible and distinguishable.                                                                                                    | [Visual system](VISUAL_SYSTEM_EVIDENCE.md); [landing evidence](LANDING_EVIDENCE.md)                                          |
| X-02 | At 375px, landing, Blog, article, authentication, Dashboard, create/Review, and Settings remain operable with no horizontal page scroll and a working navigation drawer. Cover-file selection and mobile save/publish remain recorded gaps, not failures here. | [Public mobile](PUBLIC_MOBILE_EVIDENCE.md#partial-baseline); [signed-in mobile](SIGNED_IN_MOBILE_EVIDENCE.md#browser-matrix) |
| X-03 | Keyboard-only traversal reaches and operates the account menu, mobile drawer, editor toolbar, Review controls, delete dialog, and comment More menu. Focus stays visible, dialogs contain focus, and Escape restores the trigger.                              | [Journey 5](ACCESSIBILITY.md#journey-5-navigate-and-account); [interaction states](INTERACTION_STATES_EVIDENCE.md)           |
| X-04 | No uncaught console error appears, and no failed required request blocks a journey. Development-only hot reload and websocket noise may be excluded, but record anything unexpected.                                                                           | [Engineering limits](KNOWN_LIMITATIONS.md#engineering-and-verification)                                                      |

## Covered by existing evidence

These checks are not re-run. The linked records remain authoritative for the
revisions they name.

- Deep keyboard and responsive matrices: [Journey 1](ACCESSIBILITY.md#journey-1-discover-and-read),
  [Journey 2](ACCESSIBILITY.md#journey-2-engage),
  [Journey 3](ACCESSIBILITY.md#journey-3-author),
  [Journey 4](ACCESSIBILITY.md#journey-4-manage),
  [Journey 5](ACCESSIBILITY.md#journey-5-navigate-and-account), and
  [Journey 7](ACCESSIBILITY.md#journey-7-public-author-page-and-catalogue).
- Narrow widths beyond 375px: [public](PUBLIC_MOBILE_EVIDENCE.md#partial-baseline),
  [signed-in](SIGNED_IN_MOBILE_EVIDENCE.md#browser-matrix),
  [workspace](WORKSPACE_MOBILE_EVIDENCE.md#browser-matrix), and
  [editor](EDITOR_MOBILE_EVIDENCE.md#empty-shell-browser-matrix).
- Notification drawer, retention, undo, follow-back, and phone checks:
  [notification evidence](NOTIFICATIONS_EVIDENCE.md#current-revision-summary).
- Comment conversations, phone follow-up, and outstanding acceptance:
  [comment evidence](COMMENT_CONVERSATIONS_EVIDENCE.md).
- Saved and Liked presentation states:
  [initial](ACCESSIBILITY.md#saved-and-liked-initial-presentation-2026-10-26),
  [time groups](ACCESSIBILITY.md#saved-and-liked-time-group-presentation-2026-10-27),
  and [card primitives](ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31).
- Author page, catalogue, and username behavior:
  [author profile](AUTHOR_PROFILE_VERIFICATION.md),
  [usernames](USERNAMES_EVIDENCE.md), and
  [signup usernames](USERNAMES_SIGNUP_EVIDENCE.md).
- Typography, surfaces, spacing, density, and page states:
  [typography](ACCESSIBILITY.md#typography-system-2026-11-06),
  [surfaces](SURFACES_EVIDENCE.md), [spacing](SPACING_EVIDENCE.md),
  [density](DENSITY_EVIDENCE.md), and [page states](PAGE_STATES.md).

All browser evidence is Chromium only. A real screen reader, physical devices,
Firefox, and Safari remain unverified. Those are accepted limits, not failures
of this pass.

## Run log

Runs are appended newest last. Do not edit an earlier entry after the revision
it covers changes.

### 2026-11-19 release review

| Field          | Value                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Reviewer       | PK                                                                                                                     |
| Date           | 2026-11-19                                                                                                             |
| Revision       | `5ca075460255cf3c3321011107baab857cb76816` on `docs/release-review-checklist`, working tree with documentation changes |
| Branch         | `docs/release-review-checklist`                                                                                        |
| Environment    | Chromium, local dev server, development Convex deployment                                                              |
| Viewports      | 1280px and 375px, light and dark                                                                                       |
| Accounts       | Author and second reader                                                                                               |
| Fixtures       | Disposable draft and post created and deleted; no pre-existing content modified                                        |
| Automated gate | Not part of this pass; the release PR records the full check sequence                                                  |
| Result         | Pass, 23 of 23 Verify items: signed out 5, reader 7, workspace 7, cross-cutting 4                                      |
| Failures       | None                                                                                                                   |
| Accepted gaps  | Existing entries only; no new gap accepted                                                                             |
| Sign-off       | PK, 2026-11-19                                                                                                         |
| Cleared for PR | Yes                                                                                                                    |

### Run template

| Field          | Value                                                                |
| -------------- | -------------------------------------------------------------------- |
| Reviewer       |                                                                      |
| Date           |                                                                      |
| Revision       | `git rev-parse HEAD`                                                 |
| Branch         |                                                                      |
| Environment    | Chromium version, local dev server, development Convex deployment    |
| Viewports      | 1280px and 375px, light and dark                                     |
| Accounts       | Author and second reader                                             |
| Fixtures       | Created, deleted, or intentionally retained                          |
| Automated gate | Link to the release PR checks                                        |
| Result         | Pass only when every `Verify` item passed; record per-section counts |
| Failures       | IDs with observed behavior and evidence                              |
| Accepted gaps  | Links to known-limitations entries and the maintainer's decision     |
| Sign-off       | Reviewer name and date                                               |
| Cleared for PR | Yes or no                                                            |

## After the run

- Record the entry above before marking the release readiness item complete.
- Update [status](status.md) with the next action, and mark the roadmap item
  complete only when the recorded run covers the candidate.
- Add any accepted gap to [known limitations](KNOWN_LIMITATIONS.md) with its
  retest trigger before the release PR handoff.
- Carry the reviewed revision into the release PR so the checks and the review
  refer to the same commit.
