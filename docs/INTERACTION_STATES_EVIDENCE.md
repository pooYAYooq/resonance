# Interaction states evidence

This records the focus and navigation audit; it is not a WCAG conformance claim.

## Tested revision

- Date: 2026-11-09.
- Branch: `feat/visual-interaction-states`, based on
  `f3269ffb95bd3565fb9ec6cea03f87537f45cc77`, with the interaction-state
  changes applied.
- Local Next.js development server on port 3000, started after clearing
  `.next` so the checked CSS was not served from a stale development cache.
- Chromium through Playwright on Linux, viewports 1280x900 and 375x812, light
  and dark themes. The touch pass used Chromium's `hasTouch` emulation at
  375x812.
- Computed styles were read after disabling transitions and animations in the
  harness. Headless Chromium stalled finite transitions at time zero in this
  environment; the measurements therefore describe settled target states, not
  transition frames.

## Confirmed defects before repair

| Surface                                                      | Defect                                                                                                                                                                                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login and sign-up fields, default buttons                    | The generated primitive tinted its 1px border with `--ring` while the app outline also drew a 2px `--ring` outline with a 2px offset. Both themes showed the same two orange lines separated by a background-coloured gap.                      |
| Login outline button, navbar theme and notification controls | The light theme changed the resting 1px `--input` border to the focus ring colour, adding a second orange line inside the outline.                                                                                                              |
| Editor formatting toolbar                                    | The Paragraph block-type trigger repeated the border-plus-outline pattern. Selected theme controls and BlockNote's paragraph trigger are included in the repaired selector set.                                                                 |
| Workspace sidebar                                            | The first row's focus outline was clipped by the navigation scroll container at its top edge. Rows immediately before the active row had their lower 2px outline covered by the active row's fill. Both were visible in light and dark at 1280. |
| Mobile navigation drawer                                     | The first row (Home when signed out, profile when signed in) was clipped by the drawer's scroll container at 375.                                                                                                                               |
| Settings, account card                                       | At 375, the account email's min-content width pushed the 44px Sign Out button past the card's right edge and the card's `overflow-hidden` clipped it.                                                                                           |
| Editor formatting toolbar, disabled controls                 | Disabled BlockNote ghost controls (Nest block and Unnest block) received the global muted fill and input border instead of the quiet ghost treatment used elsewhere.                                                                            |

Before and after focus measurements for representative controls:

| Control                     | Before                                                          | After                                                    |
| --------------------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| Login email input, light    | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border `--input`          |
| Login default button, light | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border transparent        |
| Login outline button, light | outline `2px --ring` offset 2; border `--ring`                  | outline `2px --ring` offset 2; border `--input`          |
| Invalid login input         | red destructive border under the focus outline                  | unchanged red destructive border under the focus outline |
| Workspace sidebar row       | outline offset 2, overlapped or clipped by the scroll container | outline offset -2, fully inside the 44px row             |
| Editor Paragraph trigger    | border `--ring` plus outline                                    | border `--input` plus outline                            |

## Repairs

- The global keyboard-focus rule keeps one 2px `--ring` outline with a 2px
  offset and clears component ring, inset-ring, and ring-offset shadows.
- Transparent-border buttons keep their transparent border on focus. Outlined
  buttons and border-input controls keep their resting border. Selected
  border-input buttons keep their selected border. Invalid fields keep the
  destructive border so the error state survives focus.
- Workspace and drawer navigation rows use a 2px inset outline, keeping the
  same theme indicator without clipping or overlap.
- The Settings account row now lets the email wrap and keeps the Sign Out
  button inside the card.
- Disabled BlockNote ghost controls keep transparent backgrounds and borders,
  matching the existing disabled ghost treatment.

## Browser results after repair

| Surface / state                                | Result                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Login field and default button, light and dark | One 2px theme outline at offset 2. Field border stayed `--input`; button border stayed transparent.                                                                                                                                                                |
| Login outline button, light and dark           | One theme outline. Border stayed `--input` in light and the dark neutral border in dark.                                                                                                                                                                           |
| Login invalid submit, both themes              | Focus moved to the invalid fields; each kept its destructive border under the orange outline and its error text.                                                                                                                                                   |
| Blog and marketing post cards, light and dark  | Post title, author, tag, Save and Read controls retained one 2px theme outline. The rounded card overflow did not clip the measured title or action focus rings.                                                                                                   |
| Workspace sidebar, 1280, both themes           | Dashboard (first row), Write a Post before the active Drafts row, the active row, and the collapsed active row all measured a 2px outline at offset -2 with no clipped or overlapped edge.                                                                         |
| Mobile drawer, 375, signed out and signed in   | Home and the signed-in profile row retained a fully visible inset outline. The menu trigger measured 44x44.                                                                                                                                                        |
| Settings appearance select                     | One 2px outline; the previous 2px component ring-offset shadow was gone.                                                                                                                                                                                           |
| Settings Sign Out, 375, both themes            | The 88x44 button sat fully inside the 331px card and kept the theme outline.                                                                                                                                                                                       |
| Editor formatting toolbar                      | Paragraph showed its resting border plus one outline; Bold and Colors showed one outer outline; no inner focus border remained.                                                                                                                                    |
| Editor disabled Nest block / Unnest block      | Transparent background and border with muted text.                                                                                                                                                                                                                 |
| Account menu items, workspace sidebar          | Each focused menu item kept the 2px theme outline at offset 2 inside the menu padding; the focus fill was the selected-looking accent background customarily used by the menu.                                                                                     |
| Slash-menu selected option                     | The selected row kept its border, 1px background separation and semibold weight. Its role is a suggestion row rather than an individually tabbed control.                                                                                                          |
| Touch-capable keyboard path, 375               | Keyboard Tab retained visible 2px outlines on the back link, both login fields, the 44px password toggle, and the 44px submit button. Tapping the 44px menu trigger opened the drawer.                                                                             |
| Pointer states                                 | The primary action kept its resting fill, changed to `--primary-hover` on hover and `--primary-pressed` while pressed.                                                                                                                                             |
| Selected states                                | Active navigation uses `aria-current` with a visible marker and fill (marker awaits browser verification); theme buttons expose `aria-pressed` and the selected border/fill; tag checkboxes show the checked icon and border; Like and Save expose `aria-pressed`. |
| Disabled states                                | Disabled controls keep muted text; ghost and BlockNote toolbar controls keep transparent fills and borders. The profile Save control with `aria-disabled="true"` kept its muted fill and input border while focused.                                               |

## Page-entry motion

Pages use a 450ms fade and short rise. Create remains stationary, and Marketing
uses its existing entrance. Reduced motion disables the page-entry animation.
PK visually approved the light and dark workspace themes. The complete
reduced-motion visual review was not performed; PK agreed to proceed with
that gap recorded.
