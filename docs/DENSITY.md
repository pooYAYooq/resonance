# Density

Density adoption is in progress. This document defines the agreed rules; it
does not assert that every control has been verified against them yet.
[Density evidence](DENSITY_EVIDENCE.md) records the checks and remaining work.

Resonance uses three levels:

- **Comfortable** for reading-oriented content and comments, preserving their
  content-driven height and established reading rhythm.
- **Standard** for navigation, collections, notifications, forms and dialogs.
- **Compact** for repetitive workspace management rows and toolbars.

Standard controls have a 36px desktop minimum height; compact workspace
actions have a 32px minimum. Standalone icon buttons and row actions meet the
applicable minimum in both dimensions. Below 768px, and whenever the primary
pointer is coarse, standalone clickable targets are at least 44 × 44 CSS
pixels. The actual hit area matters: an associated clickable label can provide
the target for a checkbox or radio. Inline text links are considered separately.

Text-bearing controls take their width from their content and only raise their
height. Give the square minimum to icon-only controls; applying a fixed width
floor below a label's min-content stops flex rows from wrapping and lets the
label overflow instead.

The spacing roles in [Spacing](SPACING.md) remain the default. Use a density
override for a recurring density relationship or a specific usability need,
not simply to make a surface tighter. Content can make rows and controls taller;
avoid truncation or overlapping interactive areas to reach a fixed height.

Draft and published management rows use 16px desktop vertical padding and
20px horizontal padding. Collections, comment cards, notification detail
alignment, and form and dialog relationships retain their established spacing.
The reader's 700px measure and 20px block rhythm, and the editor's 808px frame
and 54px gutters, remain protected. The editor's block-color popover may widen
to fit usable targets, and its narrow formatting toolbar groups controls into
wrapped rows. On narrow layouts and with a coarse pointer, a fixed bottom
writing toolbar replaces the floating block handle and selection toolbar.
Insert, Format, Block actions, Colors and the keyboard-dismiss control are 44px
targets. Insert opens a searchable grouped block picker; the actions panel
offers the same picker with Back and Close navigation, while `/` remains an
optional shortcut without desktop shortcut badges. Block actions keep Move up
and Move down available for repeated moves and show disabled boundary states.
Formatting controls wrap at 44px; text and background colours use labelled
swatches with the current choice and a Default reset. Panels share placement
above the toolbar, a heading, close and back controls, internal scrolling and a
bounded height. Choosing a block inserts it; leaving the picker does not change
the document. The desktop block panel still locks background scrolling while
open and allows its picker list to scroll. The desktop formatting toolbar's
color trigger retains its original size as a touch-target exception; mobile
controls are full touch targets. Swatch dots stay 20px inside 36px desktop and
at least 44px touch buttons. On narrow screens the authoring header scrolls with
the document; only the workspace navbar remains sticky. Do not change the
spacing scale or use density to repair focus ring composition; that interaction
work remains separate.
