# Landing evidence

The V1-29 landing redesign was checked on 2026-11-18 against the local Next.js
development server and the development Convex deployment. The working revision
was branch `feat/landing-publishing-showcase` at `b713b0e` plus the uncommitted
landing changes.

## Environment

- Playwright 1.63.0 with its bundled Chromium, headless on Linux.
- Fresh page load for every width/theme combination.
- Widths: 320, 375, 768, 810, 1024, 1280, and 1440 CSS pixels at 900px height.
- Light and dark themes, with reduced-motion enabled.
- The landing's authored showcase is the tested surface; the Blog remains the
  live reading path.

## Results

The landing rendered without document-level horizontal overflow at every width
and theme. The measured `scrollWidth` stayed below the viewport:

| Width | Card width | Card radius | Stage selector | Visible indicator |
| ----- | ---------- | ----------- | -------------- | ----------------- |
| 320   | 276px      | 2px         | Horizontal     | 92 × 2px          |
| 375   | 331px      | 2px         | Horizontal     | 110 × 2px         |
| 768   | 708px      | 2px         | Horizontal     | 236 × 2px         |
| 810   | 750px      | 2px         | Horizontal     | 250 × 2px         |
| 1024  | 948px      | 2px         | Horizontal     | 316 × 2px         |
| 1280  | 836px      | 2px         | Vertical       | 2 × 79px          |
| 1440  | 848px      | 2px         | Vertical       | 2 × 79px          |

- At 320, 810, and 1440, each stage was selected in the browser. Draft, Review,
  and Published all rendered their own panel, and the visible indicator moved to
  the selected item. The mock interiors contributed no focusable links,
  buttons, or inputs.
- The hero and closing CTA both expose `Start writing` to
  `/auth/sign-up`. The hero and closing CTA expose the public Blog path, and the
  closing CTA also exposes `Read the Blog first`.
- The retired recent-posts and published-post stats sections are absent. The
  landing's code no longer fetches Convex content.
- No console errors were recorded in the light 1440px pass.
- The focused landing tests cover the four capabilities, the three stage
  panels, the selected Design and Culture tags, the `2 / 5` draft count, the
  closing CTA's sign-up destination, and its centered auth action.

## Gaps

- This is headless Chromium, not a physical-device, Windows Chrome, Safari, or
  Firefox check.
- A real screen reader was not used. The previews are `aria-hidden`; the stage
  tabs expose summaries, and the captions are intentionally illustrative.
- Continuous resizing of an already-loaded page was not part of the final
  matrix. Pages were loaded fresh at each width, which is the normal way the
  responsive layouts are entered.
- The landing preview is authored content. It does not provide a working editor
  or reader, and it does not represent live posts. See
  [known limitations](KNOWN_LIMITATIONS.md#landing).

Repeat the matrix after changes to the landing sections, the stage selector,
the preview surfaces, the 1280px stage breakpoint, the landing page gutters, or
the `AuthCTA` destination.
