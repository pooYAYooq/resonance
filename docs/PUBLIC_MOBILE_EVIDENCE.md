# Signed-out mobile responsive evidence

> The Home rows in this baseline predate the V1-29 landing redesign. Use
> [landing evidence](LANDING_EVIDENCE.md) for the current landing coverage. The
> Blog, post, author, login, and sign-up coverage below remains the historical
> record for the `2876d92` revision. The Blog hero published-post count was
> added after this baseline; the Blog page tests cover its copy and query, but a
> new mobile browser pass for the count line has not been recorded.

## Partial baseline

On 2026-11-15, Playwright-managed Chromium on Linux checked the local Next.js
development server against the development Convex deployment. The checked-out
revision was `2876d92`, with no product code changes. Browser viewports were
320 × 700 and 375 × 700 CSS pixels; these are not physical-device checks.
No fixture content was changed; PK signed in during the separate Review
browser check noted below.

- Home, Blog, a published post, an author profile, login, and sign-up loaded
  at both widths in light and dark themes. After the navigation control or
  auth inputs appeared, the document scroll width did not exceed the viewport.
  Blog results were also awaited before measuring.
- Full-page screenshots of those six routes were inspected at both widths in
  both themes. The post conversation was also inspected after its comments
  loaded in all four combinations, with no document-level horizontal overflow.
- On Blog, the navigation drawer opened with Enter and Escape restored focus
  to its trigger; search for `design` produced the expected query and results
  fragment. At each width and theme, the Topics control opened, selecting Design
  navigated to its filtered URL, and Blog → post → author navigation worked.
- On login and sign-up, password show/hide and empty-form validation were
  exercised at both widths in both themes. The expected validation messages and
  invalid-field states appeared without creating an account or signing in.
- From the loaded post conversation, Sign in opened login with the article as
  `returnTo`; the login-to-sign-up link preserved that destination at both
  widths in both themes. PK subsequently signed in as Phone Preview in the
  OpenCode Review browser and landed on that article with signed-in navigation.
  This was a desktop-layout browser check, not mobile authentication acceptance.
- At both widths in both themes, keyboard activation of Blog in the Home
  drawer closed the drawer and moved focus to the Blog heading. Search retained
  input focus after Enter. Keyboard expansion of a reply thread loaded its
  replies and retained focus on the Hide replies button, without document-level
  overflow. One loaded thread included a deleted-comment target.
- Tab traversal sampled the six routes in each width/theme combination. The
  Next.js development-tools portal was included in that development-server tab
  order; the sample is not a comprehensive visible-focus or accessibility
  audit.
- For the Blog drawer trigger, search and Topics controls, and the first auth
  field, password toggle and submit button on each auth page, computed
  `:focus-visible` styles included a solid outline at both widths in both
  themes. This checks sampled styles, not their contrast or visual perception.
- A subsequent Tab traversal reached the development-tools portal after 53
  Blog, eight login, and nine sign-up stops at each width and theme. Each stop
  had a computed outline or box shadow; this mechanical check does not establish
  that the indicator is visually distinguishable or has sufficient contrast.

No responsive defect was confirmed in these checks. This is not full Stage 1
acceptance: remaining work includes complete keyboard and focus journeys,
mobile authentication return navigation, and any necessary physical-device
checks. OAuth was not exercised. A real screen reader was not used. Existing
independent limitations remain in
[known limitations](KNOWN_LIMITATIONS.md).

Repeat affected checks after changes to the corresponding layout, controls,
navigation, authentication, or content.
