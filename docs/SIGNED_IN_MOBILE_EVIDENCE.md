# Signed-in reader responsive evidence

## Browser matrix

On 2026-11-15, the Windows Chrome `chrome-desktop-idrrq0i` session, driven
through the browse extension from OpenCode in WSL, used the signed-in Phone
Preview account against the local development server and the development Convex
deployment. Viewports were 320 × 812 and 375 × 812 CSS pixels; these are desktop
Chrome viewport emulations, not physical devices. The product revision was
`2876d92`; no fixture content was changed.

- Feed, Saved, Liked, and Notifications loaded at both widths in light and dark
  themes (16 combinations). Document scroll width was 308px at 320 and 363px at
  375, so no document-level horizontal overflow occurred. No page errors were
  observed.
- The signed-in article route also loaded at both widths and themes with its
  conversation, composer, and existing comments after scrolling. Scroll width
  matched the other reader routes, and the signed-in composer replaced the
  sign-in prompt. No comment was submitted.
- Full-page screenshots were inspected for all four dashboard routes at 320
  light, 320 dark, 375 light, and 375 dark, and for the article at 320 light and
  375 dark. No clipping or unusable control was identified. Full-page article
  captures taken after scrolling show the sticky header at the scroll position;
  that is a capture effect, not an overlap at the top of the page.
- The navigation drawer opened at both widths and themes, exposed Saved, and
  Escape closed it and restored focus to its trigger.
- The notification drawer opened from the header; Escape closed it and restored
  focus to its bell trigger.
- The Saved time group collapsed and reopened at both widths and themes.
- Notification Load more appended items at 320 dark and 375 light. Focus moved
  to the first appended notification's named avatar link, matching the
  documented list focus-restoration behavior and its component tests. A
  replacement Load more control remained available.
- Representative navigation, notification, and Read controls had
  `:focus-visible` outlines at 320 and 375. This samples computed styles, not
  their contrast or visual perception.
- Feed and collections exposed at most three visible items per route, so their
  pagination was not exercised. Collection removal focus and notification
  deletion were not exercised because they would change fixture data.

This matrix covers the signed-in reader slice's browser-width checks. It is not
physical-device, real-screen-reader, non-Chromium, or WCAG acceptance. Earlier
signed-in evidence is in
[accessibility evidence](ACCESSIBILITY.md#feed-and-blog-cards-2026-10-30) and
[known limitations](KNOWN_LIMITATIONS.md#saved-and-liked-collections).

Repeat affected checks after changes to the reader shell, feed or collection
cards, notification rows, pagination, authentication helpers, or responsive
layout.
