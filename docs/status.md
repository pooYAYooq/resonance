# Project status

The resume point for this revision. [ROADMAP.md](../ROADMAP.md) owns scope and
completion; GitHub owns PR state. Replace outdated notes rather than appending
a session history.

## Current focus

V1-23 is complete in this revision. Signed-out public/auth, signed-in reader,
and workspace shell have 320px and 375px browser matrices in both themes. The
editor content was checked at 320px and Review at both widths. The workspace
pass fixed published-row tag clipping. The accepted gaps are recorded in
[known limitations](KNOWN_LIMITATIONS.md); evidence is in
[public mobile evidence](PUBLIC_MOBILE_EVIDENCE.md),
[signed-in reader evidence](SIGNED_IN_MOBILE_EVIDENCE.md),
[workspace mobile evidence](WORKSPACE_MOBILE_EVIDENCE.md), and
[editor mobile evidence](EDITOR_MOBILE_EVIDENCE.md).

Comment conversations are implemented. Android checks and remaining clipboard
and screen-reader gaps are recorded in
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

Choose the next gated slice: the V1-28 Dashboard Overview design session or the
V1-29 Landing design session. V1-28 is recommended first because it is next in
the delivery order and may change the architecture. Do not reopen completed
responsive or visual-system work. Physical-device, non-Chromium, and
real-screen-reader gaps stay recorded in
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
