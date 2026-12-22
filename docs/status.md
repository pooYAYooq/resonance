# Project status

The resume point for this revision. [ROADMAP.md](../ROADMAP.md) owns scope and
completion; GitHub owns PR state. Replace outdated notes rather than appending
a session history.

## Current focus

Portfolio guest access is implemented and locally verified. Verify the
enabled flow on a development deployment before rollout.

Custom profile photos remain in progress.

v1.0 is complete in this revision. All 29 delivery items are Done.
[Release review](RELEASE_REVIEW.md) records the maintainer's 2026-11-19 pass:
all 23 release-critical checks passed with only the existing accepted gaps. The
1.0.0 package version and CHANGELOG entry, the release PR, and the completed
worktree inventory are part of this release. Capability acceptance is
summarized in [the acceptance matrix](../FEATURES.md#acceptance), and accepted
verification limits remain in [known limitations](KNOWN_LIMITATIONS.md).

A portfolio demo deployment is live at
[https://resonance-sand-phi.vercel.app/](https://resonance-sand-phi.vercel.app/).
The demo community uses three fictional profiles and six sample posts. The
public site shell and the README both state that the community content is
fictional sample data.

## Next action

Verify guest access on a development deployment. Verify
[custom profile photos](KNOWN_LIMITATIONS.md#custom-profile-photos)
before returning to moderation. Remaining scope is in
[the roadmap](../ROADMAP.md#post-10-not-committed). The demo deployment is a
portfolio showcase, not a public launch.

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
- The public demo is a portfolio showcase, not a public launch. Its profiles,
  posts, comments, and interactions are fictional sample data, and
  public-content moderation and reporting remain post-v1.0.

## Read when relevant

- [Roadmap](../ROADMAP.md): scope, estimates, dependencies, and deferrals.
- [Release review](RELEASE_REVIEW.md): release-candidate acceptance and its
  recorded runs.
- [Known limitations](KNOWN_LIMITATIONS.md): runtime and verification constraints.
- [Product direction](PHASE_3A.md) and [decisions](PHASE_3A_DECISIONS.md).
- [Capabilities](../FEATURES.md), [architecture](ARCHITECTURE.md), and
  [release notes](../CHANGELOG.md).

Local specs, plans, and raw evidence are not part of the repository's durable
record. Their lifecycle is defined in [AGENTS.md](../AGENTS.md#local-artifacts).
