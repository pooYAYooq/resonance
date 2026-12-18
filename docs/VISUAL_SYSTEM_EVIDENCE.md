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

## Reader and Review code blocks

On 2026-12-18, local changes based on `5bcb2d63` were tested in Chromium
using a temporary page that mounted both `PostBody` and `PostBodyPreview`
at the article's 700px maximum width. Fixtures included the reading-list
tutorial's HTML and JavaScript and a 300-character token with a leading tab,
spaces and trailing newlines.

At 1280px and 390px in light and dark themes, each wrapped block's scroll
width matched its client width (698px and 376px respectively). Turning Wrap
off increased internal scroll widths to 1027px, 763px and 2642px respectively.
Document widths stayed at 1268px and 378px. Both renderers highlighted the
HTML and JavaScript and displayed the plain text without tokens. Space toggled
Wrap, Tab reached Copy and Enter copied the exact source in all 24 cases,
verified by clipboard readback in an isolated browser.

This checks the body renderers in isolation. It excludes the surrounding
authenticated workflow, physical devices and screen-reader announcements.
Repeat after changes to code rendering, typography, layout or clipboard handling.

### Hanging indentation and icon controls

On 2026-12-19, the revised local implementation on the same base was checked
with all five reformatted tutorial excerpts in separate reader and Review
previews. At 390px, each renderer had 40 wrapped source lines with continuation
offsets from 17px to 85px. No code block overflowed with wrapping enabled.
Four blocks scrolled internally with wrapping disabled. At 1280px all five
excerpts fit without wrapping. Both themes passed. Keyboard navigation,
rendered text and exact clipboard readback passed for all 40 combinations of
block, renderer, theme and viewport. The isolation limits above still apply.

### Optional line numbers

On 2026-12-19, the same local previews and tutorial fixtures passed the
1280px and 390px light and dark checks with numbering initially off. After
keyboard activation, each number aligned with its source line through wrap
changes. Wrapped blocks fit their containers. Clipboard readback matched the
original source in all 40 cases. At 320px, selecting code in Chromium yielded
identical text with numbering on and off in both wrap states. Manual selection
can omit the final newline. The Copy control retains it.
