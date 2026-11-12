# Integrated visual-system verification

The V1-21 close-out pass sampled public, workspace, reader, Review, and overlay
surfaces, including interaction states. Area-specific evidence remains the
record for its tested revisions and environments. This is not deployment or
physical-device acceptance.

## Revision and environment

The pass started at `f5386400b0abf7336765f2992a1f1c690174fff5` on
`docs/visual-system-verification`, with the Dashboard and Analytics page-shell
corrections included. It used a local Next.js server, the development Convex
deployment, and server Chromium at 1280 and 375 CSS-pixel widths in light and
dark themes. Content-ready checks waited for authentication and lazy covers.
The Playwright CLI extension could not attach; Windows Chrome was not tested.

The disposable `visual-check-1794401883317@example.com` account
(`/u/reso_tnenaxd9fc`) was created through sign-up and remains because there
is no account-deletion flow. A temporary rich post was published, inspected, and
deleted. Existing fixture content was not changed.

## Results and corrections

The sampled surfaces rendered without horizontal page overflow. Checks covered
reader content, responsive cards and forms, Review, menus and dialogs, focus
return, hover, selection, and disabled states. Dashboard and Analytics lacked
the workspace page shell; both were corrected and have regression tests.

After the final code change, `pnpm check:artifacts`, `pnpm test:tooling`,
`pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test:ci`,
`pnpm test:component`, `pnpm build`, `pnpm format:check`, and
`git diff --check` passed. The build ran in a clean copy because the development
server held `.next`. Node 22.18.0 and pnpm 10.33.2 were used.

## Gaps and retest triggers

- Server Chromium samples do not establish Windows Chrome, physical-device,
  screen-reader, non-Chromium, or reduced-motion coverage. The 375px light
  rich-reader combination was not separately captured; other samples were not
  a complete page-by-theme-by-width matrix. Earlier area evidence retains its
  own coverage and gaps.
- Dashboard retains legacy previews until V1-28. Analytics' `New Followers
(30 days)` title wraps at 1280px; PK deferred its wording and visual treatment.
- Recheck affected surfaces after changes to the workspace shell, page spacing
  roles, Dashboard or Analytics grid, metric title, lazy loading, auth
  resolution, Review, Welcome, menu/dialog surfaces, or interaction-state CSS.
