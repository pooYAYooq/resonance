# Spacing

`app/globals.css` owns the application spacing roles and their Tailwind aliases.
The base remains 4px (`--spacing: 0.25rem`). General interface spacing uses
4, 8, 12, 16, 24, 32, 48, and 64px. Values are expressed in rem; pixel values
below assume the default 16px root. Both themes use the same spacing.

## Roles

Use the role that describes the relationship, even when two roles share a
value. Use ordinary scale utilities for local details without a recurring
meaning. Zero, auto, negative gutter cancellation, and safe-area expressions
remain valid structural spacing.

| Tailwind suffix                                     | Value          | Purpose                                                 |
| --------------------------------------------------- | -------------- | ------------------------------------------------------- |
| `page-gutter` / `page-gutter-md` / `page-gutter-lg` | 16 / 24 / 32px | Page side insets                                        |
| `page-block` / `page-block-md` / `page-block-lg`    | 24 / 32 / 48px | Workspace page top/bottom insets                        |
| `section`                                           | 32px           | Between major page groups                               |
| `subsection`                                        | 24px           | Between smaller groups or heading and content           |
| `stack` / `stack-tight`                             | 16 / 8px       | Related blocks / closely related content                |
| `inline` / `inline-tight`                           | 8 / 4px        | Inline relationships / tightly bound pairs              |
| `card` / `card-stack`                               | 16 / 12px      | Content-card inset / internal block gap                 |
| `panel`                                             | 24px           | Permanent panel inset                                   |
| `form`                                              | 24px           | Independent fields and external action-group separation |
| `field` / `field-support`                           | 8 / 4px        | Label/control/first support / successive support        |
| `actions`                                           | 12px           | Sibling actions                                         |
| `dialog` / `dialog-stack`                           | 24 / 16px      | Standard dialog inset / block gaps                      |
| `menu`                                              | 4px            | Standard popup container inset                          |

For example, use `p-card`, `gap-section`, or `mb-subsection`. Apply responsive
variants at consumers, not through global token changes. `SiteShell` retains
base/md/lg side-gutter steps; workspace collection/management pages retain
base/sm/lg steps. Auth keeps its current sm transition. Width constraints and
column breakpoints are independent of spacing roles.

`lib/utils.ts` registers these names with tailwind-merge so `cn()` resolves
numeric primitive defaults and semantic consumer overrides in the same class
group. Keep that registration in sync when adding or removing a spacing role.
Do not reset Tailwind's spacing namespace; it also drives sizes and positions.
Generated `components/ui/` primitives remain regenerable.

## Current adoption

SiteShell and shared section headings use equivalent named roles. Feed, Saved,
Liked, Drafts, Published, and Notifications page shells use 16/24/32px gutters
and 24/32/48px vertical insets at their existing breakpoints. Settings and
profile editing use 32px major-group spacing; profile editing's former 40px
major-group gap is 32px. Existing maximum content widths stay unchanged.

Blog and Feed card content uses 16px inset and 12px block gaps. Blog card rows
use 16px at md and 8px below md; the load-more slot keeps its 24px gap. Author
cards use 16px inset, with 24px for the featured desktop card. Public author
profile, showcase and catalogue share 24px internal side insets, stepping to
32px at md; their section and supporting spacing follows the role scale. Blog
hero/rail spacing uses scale values while existing sticky offsets and layout
stay intact.

Dashboard Overview uses 32px between its preview groups and 16px within each
preview; its management rows keep their existing density and the Welcome dialog
is unchanged. Marketing Hero, Showcase, Capabilities, and Closing CTA use 64px
vertical section insets. The landing sections rely on the `SiteContent` page
gutters rather than adding a second gutter layer. The Showcase preview surface
uses a tight 2px radius. The dashboard preview card uses 16px inset
and 12px block gaps; the footer uses 32/64px column separation and 8px link
gaps. Participating application forms opt into the scoped `spacing-form`
hooks: independent fields use 24px, label/control and control/first support
8px, successive support 4px, and the reserved error region keeps its 20px
minimum. Auth, profile identity, username, selected-work and the shared comment
composer use this treatment. Standard dialogs use 24px inset, 16px block gaps,
8px title/description and 12px action gaps; Welcome and editor dialogs keep
their authored geometry. Comment rows now use the open conversation row; the
earlier 16px row/inset measurement is superseded by the comment surface
redesign. The composer keeps the scoped form rhythm; browser measurement is
outstanding. See [comment evidence](COMMENT_CONVERSATIONS_EVIDENCE.md). The
notification
drawer uses 16px side inset, 24px bottom padding and a 16px header-to-first-row
gap; its row gaps stay 8px. The notifications page keeps its existing
toolbar/list and row spacing. Navigation, sidebar, menus, toasts and the
protected editor/reader geometry keep their existing numeric or optical values. The role definitions alone do not
assert that every existing surface already follows them.
[Spacing evidence](SPACING_EVIDENCE.md) records current verification and
remaining acceptance.

## Protected spacing

These contracts are independent of the general interface scale:

- Reader and Review: `PostBody.tsx`, `PostBodyPreview.tsx` and their
  `post-body`/`post-body-preview` rules keep 20px block spacing and 8px after
  headings, with a 700px prose maximum. Header, media, list and code spacing
  remain deliberate reading geometry.
- Editor: `DocumentStudio.tsx` and studio CSS retain the 808px document frame,
  54px canvas gutters, 40px large outer inset and 20/28/40px editing gaps.
  BlockNote's canvas, controls, menus and media forms keep their compact rhythm.
- Density: collection, notification and comment relationships retain their
  deliberate spacing, including 6px collection metadata gaps, notification
  2px offsets and 52px detail indentation. Management rows and control heights
  follow the developing [density rules](DENSITY.md).
- Navigation: Navbar retains its 12px smallest gutter and 10px vertical inset;
  MobileNavMenu/WorkspaceSidebar/AccountMenu retain optical offsets (including
  8.5px, 11px, 5.25px and 2.5px), 20px group gaps, 2px workspace row gaps and
  safe-area padding. Sidebar widths stay 312px expanded and 54px collapsed.
- WelcomeDialog retains its authored 44px/38px inset, 10px title separation
  and art/close-button positioning. The landing and Dashboard Overview retain
  their completed composition; see [landing evidence](LANDING_EVIDENCE.md) and
  [Dashboard evidence](DASHBOARD_EVIDENCE.md).
- Vendor popup items, tooltip/toast geometry, anchor/scroll offsets and
  decorative positioning retain their existing fit/interaction contracts.

This list identifies preserved contracts, not a completed occurrence audit.
The spacing pass reconciled the recorded remaining exceptions and their
verification in [spacing evidence](SPACING_EVIDENCE.md). The composer and
surrounding comments-section spacing use the role scale; individual comment-row
density and control heights remain protected.
