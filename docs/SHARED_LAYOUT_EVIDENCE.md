# Shared public layout verification

Verification on 2026-11-11 used the uncommitted working tree based on `b0557af`,
a local Next.js development server and the development Convex deployment.
Browser viewports are CSS sizes, not physical devices. No fixture data was
changed. The fixture author was used for the signed-in checks and left signed
out.

The focus and menu checks below used Playwright-driven Chromium at 1440 × 900
and 375 × 667. The route, footer, and workspace checks used the in-app browser
on the same working tree before the simplified focus and menu-dismissal
revision; the results below supersede their earlier focus observations.

## Route and layout coverage

- Anonymous desktop: Home to Blog focused the Blog heading and showed the
  compact footer. Blog to Home retained the same Navbar DOM node, focused the
  Home heading, and showed the marketing footer. Browser Back to Blog retained
  the same node and focused the Blog heading. A fresh check on the revised
  revision repeated this with a tagged Navbar node and the same outcome.
- At 375 × 667, Blog search for `design` updated the query and results fragment
  while focus stayed in the search input. The navigation drawer opened; Escape
  closed it and restored focus to its trigger. In dark mode, Tab reached the
  trigger, Enter opened the drawer, and Escape restored trigger focus; its Home
  link closed the drawer and focused the Home heading.
- Signed-in desktop: Settings and Edit profile rendered at their existing URLs
  with the workspace sidebar. Anonymous `/settings?tab=account#appearance`
  redirected to login with that full destination encoded in `returnTo`. The
  same held for `/profile/edit?section=identity#username`.
  At 375 × 667, Settings rendered the mobile Navbar and its drawer exposed
  workspace navigation.
- Create initially focused the title. An existing draft entered Review without
  editing it; the sidebar and navigation were absent in Review at desktop and
  375 × 667. No publish or save was attempted.
- In desktop light, Blog → post → author profile → author catalogue focused
  each destination heading. At 375 × 667 in dark mode, catalogue → post →
  author → catalogue also focused each destination heading.
- On desktop light and at 375 × 667 in dark mode, Blog search for `design`
  produced `/blog?q=design#blog-results`. Back restored `/blog` and an empty
  search value; Forward restored the query, fragment and value. Focus remained
  in the search input throughout.
- Blog reported all eight posts and no Load more button. The sampled author
  catalogue contained four posts and no Load more button; neither exceeds its
  12-item page size, so browser pagination could not be exercised.

## Revised focus and menus

- Anonymous desktop Home → Blog → Home and Browser Back to Blog kept the tagged
  Navbar node connected across every transition, focused each destination
  heading once, and switched between the compact and marketing footers.
- Anonymous 375 × 667: the drawer's Blog and Home links kept the same Navbar
  node, closed the drawer, focused the destination heading, and switched the
  footer variant. Escape restored focus to the drawer trigger.
- A post navigation was delayed four seconds at the RSC request. The clicked
  post link kept focus while the source page remained visible; when navigation
  completed, the post heading received focus despite that earlier interaction.
  This matches the chosen policy: the destination heading receives focus when
  navigation completes, even if the user interacted with the still-visible
  source.
- No public route has a loading boundary, so a temporary post `loading.tsx` was
  added for this check and removed afterwards. With the RSC response delayed,
  the pathname changed while only the loading text was present, and focus moved
  to `main`. When the heading replaced the loading text about 0.6 seconds later,
  focus stayed on `main`. Repeating with a navigation link focused 200 ms after
  the pathname change kept focus on that link when the heading arrived. Content
  that appears after the route change does not take focus.
- Signed-in desktop account menu: Profile from `/blog` closed the menu and
  focused the author heading; Profile on the same author path closed the menu
  and restored the trigger; an outside click closed the modal overlay without
  restoring the trigger and left focus on the document body.
- Workspace account menu at desktop: with the nonmodal menu open on Settings,
  clicking the Appearance select dismissed the menu and kept focus on the
  select.
- Signed-in 375 × 667 drawer: the same-path Blog link closed the drawer and
  restored the trigger. The notification drawer at desktop closed on a backdrop
  click and restored focus to the bell.
- Sign-out: the confirmation dialog appeared; confirming it signed the fixture
  author out, returned to `/`, focused the Home heading, and left no dialog
  open.

## Checks

The ordered pre-PR checks passed on this working tree on 2026-11-11 after the
final code change: artifact check, tooling (27 tests), lint, standalone
typecheck, edge tests (917), component tests (1,291), and production build.

## Remaining acceptance

- Real pagination needs more than 12 published posts in the selected
  collection.
- The fixture data had only a follow notification, so following a notification
  to the currently displayed conversation could not be exercised in the
  browser; that case remains component-tested.
- The intentionally focused outside control during dismissal was not reproduced
  in a real browser. The 375 px mobile drawer is full width and has no backdrop
  area, and the notification drawer check covered only a backdrop click with
  focus on the document body. These cases remain component-tested.
- Broader menu dismissal across viewports and themes, browser auth resolving,
  and physical devices have not been exhaustively checked.

Repeat relevant checks after changes to navigation, focus, authentication, or
workspace Review, and run the complete pre-PR checks after code changes.
