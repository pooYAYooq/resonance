# Project status

The resume point for this revision. [ROADMAP.md](../ROADMAP.md) owns scope and
completion; GitHub owns PR state. Replace outdated notes rather than appending
a session history.

## Current focus

A full conversation page is available from the article comment count. Its
desktop browser checks cover 1280px light and 375px light/dark, reply expansion,
and comment-link copying. Android phone checks passed for navigation, reading,
posting, editing, deletion with a reply, notifications, and themes/keyboard
behavior. Clipboard acceptance is
deferred by PK to the Vercel HTTPS deployment; no real screen reader is available. Comment conversations and their editorial surface redesign are implemented in
the working tree. The article and focused page now share one open conversation
row with relative timestamps, a timestamp permalink, a per-comment More menu,
plain teal Author and You labels, and equally readable root/reply text. Reply is hidden on your own
comments, sibling replies carry a target label, and the focused composer never
targets you. Automated comment checks pass. The full component suite has
intermittent timeouts and input races in CreateRoute and MobileEditorToolbar; a
standalone CreateRoute run and the full single-worker component suite passed.
Remaining acceptance and the full PR
checklist must remain visible. Automated results and remaining human checks are in
[comment conversation evidence](COMMENT_CONVERSATIONS_EVIDENCE.md).

V1-22 shared page-state language is complete in this revision. Its guidance,
changes and verification are recorded in [page states](PAGE_STATES.md), with
screen-reader verification gaps in [known limitations](KNOWN_LIMITATIONS.md).

V1-21 visual-system verification is complete and recorded in
[visual-system evidence](VISUAL_SYSTEM_EVIDENCE.md). The Analytics metric-title
wrap remains deferred to PK's later wording and visual pass. V1-20 post-card
coverage is recorded in [accessibility evidence](ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31).
Landing is V1-29 and Dashboard Overview is V1-28, after responsive polish and
before release readiness.

## Next action

Prepare the PR checklist with the recorded screen-reader gap and approved
post-deployment clipboard retest. Evidence and verification limitations are recorded in
[comment conversation evidence](COMMENT_CONVERSATIONS_EVIDENCE.md).
The shared public layout and its remaining browser gaps are recorded in
[shared layout evidence](SHARED_LAYOUT_EVIDENCE.md) and
[known limitations](KNOWN_LIMITATIONS.md).

V1-28 and V1-29 each need a design
session before implementation. V1-28 must settle the dashboard's
purpose, composition, and data needs, and may change the architecture. V1-29
uses authored mock visuals, not live posts. The public Blog and signed-in feed
matrices, plus search and responsive filter regressions, are recorded in
[accessibility evidence](ACCESSIBILITY.md#feed-and-blog-cards-2026-10-30).
The remaining physical-mobile verification for auth is recorded in
[known limitations](KNOWN_LIMITATIONS.md#authentication-and-sessions).

Saved and Liked behavior remains documented in
[Features](../FEATURES.md#private-collections), with its grouping acceptance in
[accessibility evidence](ACCESSIBILITY.md#saved-and-liked-time-group-presentation-2026-10-27)
and the current card matrix in
[the same document](ACCESSIBILITY.md#saved-and-liked-card-primitives-2026-10-31).
Collection deferrals remain in [the roadmap](../ROADMAP.md). Existing username,
profile, accessibility, and author-page gaps remain with their
[limitation records](KNOWN_LIMITATIONS.md). Changes affecting notifications
reopen the relevant checks under the evidence document's retest triggers.

## Blockers and constraints

- V1-28's purpose, composition, and data needs are unresolved and may change
  the architecture. No estimate or implementation starts before its design
  session.
- V1-29 uses authored mock visuals, not live posts. The current landing still
  renders uncurated latest posts until that slice; the gap is recorded in
  [known limitations](KNOWN_LIMITATIONS.md).
- Public-content moderation and reporting are post-v1.0. Resonance v1.0 is a
  portfolio milestone, not a public launch.
- Feed and Blog pagination status regions are component-tested, not verified
  with a real screen reader; see [known limitations](KNOWN_LIMITATIONS.md).
- The dev deployment carries disposable fixture data; existing accounts and
  retained test posts are described in [notifications evidence](NOTIFICATIONS_EVIDENCE.md).
  Browser checks delete only what they create unless the maintainer explicitly
  asks to retain fixtures.
- The app is not deployed; v1.0 is a portfolio milestone, so development data
  is disposable. A production migration would need its own rollout plan.

## Read when relevant

- [Roadmap](../ROADMAP.md): scope, estimates, dependencies, and deferrals.
- [Known limitations](KNOWN_LIMITATIONS.md): runtime and verification constraints.
- [Product direction](PHASE_3A.md) and [decisions](PHASE_3A_DECISIONS.md).
- [Capabilities](../FEATURES.md), [architecture](ARCHITECTURE.md), and
  [release notes](../CHANGELOG.md).

Local specs, plans, and raw evidence are not part of the repository's durable
record. Their lifecycle is defined in [AGENTS.md](../AGENTS.md#local-artifacts).
