# Editor mobile responsive evidence

## Empty-shell browser matrix

On 2026-11-15, the Windows Chrome `chrome-desktop-idrrq0i` session, driven
through the browse extension from OpenCode in WSL, used the signed-in Phone
Preview account against the local development server. The baseline revision was
`2876d92`, plus the uncommitted published-row fix. No draft, cover, tag, or
publish state was changed.

- `/create` loaded at 320 × 812 and 375 × 812 CSS pixels in light and dark
  themes. No recovery notice appeared, the editor was visible, and document
  scroll width stayed within the viewport. The title field measured 276px and
  331px wide respectively.
- The full-page captures were inspected at both widths and themes. The
  “Make it yours…” subtitle deliberately uses single-line ellipsis; the editor
  content, title, cover prompt, tags, and Post details remained usable.
- The five-action formatting toolbar fit within the viewport at both widths.
  Its last control ended at 302px inside the 320px viewport and at 357px inside
  the 375px viewport. The Next.js development overlay is not product UI.
- Format text, Block actions, and Colors panels opened at both widths and
  stayed inside the viewport. Escape closed the panel and returned focus to the
  ProseMirror editor.
- Chrome initially clamped the requested 375px viewport to 320px because of
  stored page zoom. The final matrix used a CDP device-metrics override so the
  measured CSS widths were genuinely 320 and 375.

## Content and Review

A short unsaved title, body, and one Technology tag were entered in the browser
profile. No recovery snapshot existed before this check.

- The content editor rendered without document-level overflow at 320px. The
  recovery snapshot was created under `resonance:draft-recovery:new:new`.
- Review rendered the title, author, tags, body, cover reminder, and disabled
  Publish action at 320 and true 375 CSS pixels in light and dark themes,
  without overflow. The 375px check used a fresh reload under a device-metrics
  override because the live resize was clamped to 320; the recovery snapshot
  restored the unsaved content.
- Start fresh cleared the title, body, and tag. An empty recovery snapshot
  remained, matching the recorded empty-snapshot limitation; it was removed
  after the check. A reload showed a blank editor, and Drafts still read
  "No drafts yet". No draft or post was saved or published.

## Not covered

Cover selection with a file, Save draft, publication, published-edit, delete,
and software-keyboard transitions were not exercised. Physical touch devices,
non-Chromium browsers, and a real screen reader remain unverified. Existing
touch-toolbar limits remain in [known limitations](KNOWN_LIMITATIONS.md).

Repeat affected checks after changes to the editor shell, formatting toolbar,
cover or tag controls, recovery flow, or review layout.
