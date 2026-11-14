# Workspace mobile responsive evidence

## Browser matrix

On 2026-11-15, the Windows Chrome `chrome-desktop-idrrq0i` session, driven
through the browse extension from OpenCode in WSL, used the signed-in Phone
Preview account against the local development server and the development Convex
deployment. Viewports were 320 × 812 and 375 × 812 CSS pixels; these are desktop
Chrome viewport emulations, not physical devices. The baseline revision was
`2876d92`, plus the uncommitted published-row fix described below.

- Dashboard, Drafts, My Posts, Analytics, Settings, and Edit profile loaded at
  both widths in light and dark themes (24 combinations). Document scroll width
  was 308px at 320 and 363px at 375, so no document-level horizontal overflow
  occurred. No page errors were observed.
- The workspace navigation drawer opened at both widths and themes, exposed the
  writing and reading groups, and Escape closed it and restored focus to its
  trigger.
- My Posts loaded at both widths and themes. Full-page screenshots were
  inspected at 320 light and 375 dark.

## Published-row tag fix

The My Posts rows clipped long tag lists at narrow widths. At 320px, the last
tag's right edge measured 418px inside a 292px card. The tag links were adjacent
inline elements with margins but no break opportunity, so the row could not
wrap inside the card's `overflow-hidden` boundary.

`PublishedRow` now lays the tag links out as a wrapping flex row with gap-based
spacing. A component regression asserts the wrapping container. The focused
`PublishedRow` suite passed 5/5, and the full component suite passed
1,362/1,362 under Node 22.

After the fix, the last tag's right edge stayed inside the card at every checked
width: 320, 375, 768, and 1280. At 320 the longest row ended at 264px inside the
292px card. The 320px light screenshot was rechecked after the change. The
earlier fixture-cover loading failure documented during the component pass was
not reproduced in this check.

## Not covered

Publish, edit, delete, draft recovery, and touch-keyboard transitions were not
exercised. The empty Create editor shell was audited separately in
[editor mobile evidence](EDITOR_MOBILE_EVIDENCE.md), with no content or draft
changes. This pass is not physical-device, non-Chromium, real-screen-reader, or
WCAG acceptance.

Repeat affected checks after changes to the workspace shell, management rows,
tag presentation, drawer behavior, or responsive layout.
