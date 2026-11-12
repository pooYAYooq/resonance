# Page-state language

These rules apply across public and authenticated routes. A shared behavior does
not require identical markup; use the existing context and components where
appropriate.

- Keep a clear page heading when the route has one. Name the content or task,
  rather than the implementation.
- While initial content or authentication is resolving, show a recognizable
  loading state with an accessible, contextual status. Do not present a pending
  query as an empty result.
- Explain what is missing in an empty state. Offer a clear next action when one
  exists; do not invent an action for a state the reader cannot change.
- For filtered or searched results, distinguish no matches from an empty
  collection and offer a way back to unfiltered content.
- For pagination, make continuation explicit, expose loading status, and preserve
  understandable focus as results arrive, including an empty or final page. Existing
  collection and Blog behaviors have different needs; keep their tested focus
  handling when changing them.
- A missing resource should identify what could not be found and offer a useful
  way back. Preserve route-specific destination and notification behavior.
- Authenticated routes wait for auth to resolve before private queries run and
  redirect signed-out visitors to sign in with the intended return path. Do not
  expose private content during sign-out or auth resolution.

The shared `EmptyState` and `WorkspaceLoading` components support common cases;
callers own their copy and recovery action. Discover uses a results-specific
skeleton. The current screen-reader and device verification gaps remain in
[known limitations](KNOWN_LIMITATIONS.md).

## Verification

The page-state pass audited existing loading, empty, pagination, not-found and
signed-in route patterns. It added contextual loading statuses, account
recovery for a missing user record, and local authentication guards for the
dashboard previews. Draft and published pagination retains focus while loading
and restores it when the final continuation control disappears.

On the working tree based on `bc25a6a416f1c998fe35c99525da51a0e333b331`,
`pnpm check:artifacts`, `pnpm test:tooling` (27 tests), `pnpm lint`,
`pnpm exec tsc --noEmit`, `pnpm format:check`, `pnpm test:ci` (917 tests),
`pnpm test:component` (1,318 tests), and `pnpm build` passed. Component tests
cover pagination focus and repeat activation as well as the new loading and
account recovery states. The [known limitations](KNOWN_LIMITATIONS.md) record
the absence of real screen-reader verification for the pagination statuses.
