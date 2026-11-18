# Project status

The resume point for this revision. [ROADMAP.md](../ROADMAP.md) owns scope and
completion; GitHub owns PR state. Replace outdated notes rather than appending
a session history.

## Current focus

V1-25 is complete in this revision. Release metadata, the supported Node range,
the canonical `typecheck` script, and the effective pnpm build-script allowlist
are aligned, and the full local CI order passed.

V1-24 is complete in this revision. Capability acceptance, evidence, and
remaining gaps are recorded in [the acceptance matrix](../FEATURES.md#acceptance).

V1-29 Landing is complete in this revision. The public Home has a hero, a
selectable draft-to-published showcase, four product capabilities, and a
closing CTA. The landing is static apart from the authenticated redirect; the
showcase uses authored preview content and the canonical Design and Culture
tags. See [landing evidence](LANDING_EVIDENCE.md).

V1-28 Dashboard Overview is implemented in this revision. The shared Dashboard
includes curated published articles and direct actions that adapt to member
activity. See [Dashboard behavior and configuration](../FEATURES.md#dashboard).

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

## Next action

The release-readiness sequence continues with V1-26, the human review checklist.
V1-25 is complete: `package.json` declares the supported Node range, the
canonical `typecheck` script, and release metadata, while
`pnpm-workspace.yaml` owns the effective build-script allowlist. The full local
CI order passed on this revision. V1-24's
[acceptance matrix](../FEATURES.md#acceptance) records each capability's state,
evidence, and remaining gaps, including the public Blog and signed-in feed
matrices in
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

- The landing showcase is authored preview content, not live posts; the Blog
  remains the live reading path. The browser and screen-reader gaps are
  recorded in [known limitations](KNOWN_LIMITATIONS.md#landing).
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
