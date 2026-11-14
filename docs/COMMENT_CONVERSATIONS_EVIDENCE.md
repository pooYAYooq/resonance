# Comment conversation verification

## Current working revision

On 2026-11-14, artifact check, 27 tooling tests, lint, typecheck, and all 939
edge tests passed. The production build passed and includes both conversation
routes. The focused CommentCard suite passed 20/20 tests, including the
post-context and clipboard-failure regressions. The standalone CreateRoute
suite passed 112/112. Two full component-suite attempts were load-sensitive:
the first had three timeouts/input races (1,356/1,359 passed); the second had
six timeouts/input races (1,353/1,359 passed), all in CreateRoute or
MobileEditorToolbar. A subsequent single-worker run passed all 1,360 tests
across 132 files. No comment test failed. Earlier, the full component suite
passed 1,357/1,357 after the review fixes.

The subsequent reading-hierarchy styling pass preserves layout order on both
surfaces. Roots and replies share 16px/17px body text, identity and reply targets
use theme-aware teal, and thread controls use the warm primary accent. Own-row
backgrounds, badge containers, decorative thread rules, and persistent action
underlines are removed. Selected destinations identify the message alongside its author.
Focused verification passed all 65 tests across CommentCard, CommentComposer,
CommentSection, CommentDestination, and CommentTimestamp, plus typecheck.

Chromium preview checks on the current revision covered the conversation page
at 1280px in light theme and 375px in both light and dark themes. The post
header remains stacked on mobile, and the 375px viewport has no horizontal
overflow. Expanding “Show 4 replies” displayed the nested conversation, and
the More menu copied the comment link and showed “Link copied.” This is
desktop-browser evidence, not physical-phone or real-screen-reader acceptance.

## Physical-phone follow-up

PK tested on Android using Chrome and Firefox over a local HTTP address.
Checklist items 1, 2, 3, 5, and 6 passed: conversation navigation, thread reading,
posting/replying, notifications, and themes/keyboard behavior. Item 4 exposed
clipboard restrictions on HTTP. The legacy copy workaround produced a false
success and was removed; the subsequent manual-copy dialog was also removed
at PK's request. Both entry points now use the Clipboard API directly and
report failures without claiming success. PK will verify copying and pasting
a comment link after the Vercel HTTPS deployment. PK confirmed that editing a
comment and deleting a comment with a reply passed on the phone. The reply
remained visible and identified its target as “Replying to a deleted comment.”
No real screen reader is available; that verification gap remains recorded for
PR review.

## Earlier automated baseline

On 2026-11-14, the working tree on `feat/comment-conversations` based on
`2db879d` passed `pnpm check:artifacts`, `pnpm test:tooling` (27 tests),
`pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci` (938 tests),
`pnpm test:component` (1,354 tests), `pnpm format:check`, and `pnpm build` after
the editorial surface redesign. The comment ordering backfill and staged
deployment are recorded in [the migration runbook](COMMENT_ORDER_MIGRATION.md).

The redesign uses one open conversation row on the article and focused pages:
relative timestamps with a full accessible date, a timestamp permalink on the
article, a per-comment More menu with Copy link, Edit, and Delete, Author and You
labels (formerly badges with a tinted own-comment row), no Reply on your own comments,
sibling-only target labels, a focused-page header Copy link, and no separate
Nearby comments block. The local design spec and implementation plan live under
`docs/superpowers/` and are not committed.

Automated tests exercise reply targeting, ownership, counts, notification
cleanup, draft recovery, account switching, unique ordering, and bounded thread
windows. The redesign tests add relative-time boundaries and hydration, the
timestamp permalink, Copy link, the More menu, own-comment treatment, the Author
flag across root comments, replies, reply windows and the focused destination,
the focused header Copy link, self-reply hiding, and sibling target labels.

A single full component run after the touch-target classes failed once without
the failing test name captured; two consecutive full reruns then passed
1,354/1,354. Retest if that flake recurs.

Those automated tests do not establish real screen-reader or physical-mobile
acceptance. The later Android results and remaining screen-reader and clipboard
gaps are recorded in the physical-phone follow-up above; see also
[known limitations](KNOWN_LIMITATIONS.md#accessibility-and-responsive-behavior).
The tests also include legacy-like-link focus, notification dismissal before
comment cleanup, overlapping comment/post cleanup without double-decrementing
unread counts, and preservation of a newer draft after an earlier submission
resolves.

Retest the affected behaviors after changes to comment identity, permissions,
thread ordering, deletion, notification handling, focus, the More menu, sharing,
relative time, or responsive layout.

## Outstanding human acceptance

Use the local app against the development deployment with two disposable
accounts and a published test article. Record the browser, device, screen
reader, and result for each check. Remove only fixtures created for the pass.

- With a real screen reader and keyboard, create a comment, open its reply
  composer, submit a reply, and follow the reply notification as the recipient.
  Check labels, loading announcements, focus after navigation, and that a
  reply-to-reply identifies its target. Confirm the composer never says
  "Replying to [your name]" and that Reply is absent on your own comment.
- Open a long thread and confirm your own comment is easy to find from the
  plain teal You label. Check the post author's teal Author label. Use the
  timestamp permalink and the More menu Copy link; confirm the "Link copied"
  toast. Check the More menu with the keyboard and on touch.
- Check relative timestamps and the full date on hover and with a screen reader.
  Confirm "Show more comments" and the earlier/later reply controls, including
  focus retention after loading.
- Open a direct destination. Confirm Back to post, Conversation, the header
  Copy link, "Viewing this reply" or "Viewing this comment", and the footer
  "View the full conversation" link. Confirm there is no separate Nearby
  comments block.
- Open the destination for your own comment and confirm the composer has no
  "Replying to" label. Open a sibling reply and confirm the label names the target
  and can be cleared.
- Edit a message and delete one with replies. Confirm the deleted author and
  body are hidden, the remaining replies stay readable, and counts and focus
  make sense.
- Repeat the core reading and posting flow at 320px and 375px, then on a
  physical phone. Check that controls, text, the confirmation dialog, and
  long threads remain usable without horizontal overflow. Check both themes at
  375px and 1280px.

The focused conversation layout groups the link action with its heading, uses
compact reply spacing, and separates the composer from the thread. Physical
phone results and the remaining real-screen-reader gap are recorded above.
