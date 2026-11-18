import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
).replace(/\s+/g, " ");

function readSource(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function ruleFor(signature) {
  const start = css.indexOf(signature);
  assert.notEqual(start, -1, `Missing rule: ${signature}`);
  const open = css.indexOf("{", start + signature.length);
  const close = css.indexOf("}", open);
  assert.notEqual(open, -1, `Missing block for: ${signature}`);
  assert.notEqual(close, -1, `Unclosed block for: ${signature}`);
  return css.slice(open + 1, close);
}

test("keyboard focus keeps one theme outline and suppresses component rings", () => {
  const rule = ruleFor(
    ':is( a, button, input, textarea, select, summary, [tabindex], [contenteditable="true"] ):focus-visible',
  );
  assert.match(rule, /--tw-ring-shadow: 0 0 #0000;/);
  assert.match(rule, /--tw-inset-ring-shadow: 0 0 #0000;/);
  assert.match(rule, /--tw-ring-offset-shadow: 0 0 #0000;/);
  assert.match(rule, /outline: 2px solid var\(--ring\) !important;/);
  assert.match(rule, /outline-offset: 2px !important;/);
});

test("primitives do not tint their resting border into a second focus ring", () => {
  const transparentButton = ruleFor('[class~="border-transparent"]');
  assert.match(transparentButton, /border-color: transparent !important;/);

  const outlinedButton = ruleFor(':is(a, button)[data-variant="outline"]');
  assert.match(outlinedButton, /border-color: var\(--input\) !important;/);

  const selectedButton = ruleFor(':is(a, button)[class~="border-input"]');
  assert.match(selectedButton, /border-color: var\(--input\) !important;/);

  const field = ruleFor(
    ':is( [data-slot="input"], [data-slot="textarea"], [data-slot="select-trigger"], select )[class~="border-input"]',
  );
  assert.match(field, /border-color: var\(--input\) !important;/);

  const checkbox = ruleFor('[data-slot="checkbox"][class~="border-input"]');
  assert.ok(css.includes(':not([data-state="checked"])'));
  assert.match(checkbox, /border-color: var\(--input\) !important;/);
});

test("invalid fields keep their error border while focused", () => {
  const rule = ruleFor(
    ':is( [data-slot="input"], [data-slot="textarea"], [data-slot="checkbox"], #post-title, select )[aria-invalid="true"]',
  );
  assert.match(rule, /border-color: var\(--destructive\) !important;/);
  assert.match(rule, /color: var\(--foreground\) !important;/);
});

test("stacked navigation rows keep the focus outline inside their bounds", () => {
  const rule = ruleFor(".app-nav-link:focus-visible");
  assert.match(rule, /outline-offset: -2px !important;/);
});

test("touch writing toolbar and panels keep bounded touch targets", () => {
  assert.match(
    css,
    /\.density-mobile-editor-toolbar \{ top: var\(--mobile-editor-viewport-bottom, 100dvh\); bottom: auto; transform: translateY\(-100%\); padding-bottom: env\(safe-area-inset-bottom\);/,
  );
  assert.match(
    css,
    /\[data-mobile-editor-toolbar\] \.density-mobile-editor-toolbar-button \{ min-width: 2\.75rem; min-height: 2\.75rem;/,
  );
  assert.match(css, /\.density-mobile-editor-panel \{.*top: calc\(/);
  assert.match(
    css,
    /\.density-mobile-editor-panel \{.*transform: translateY\(-100%\);/,
  );
  assert.match(
    css,
    /\.density-mobile-editor-panel \{.*max-height: min\(65dvh, 30rem\);/,
  );
  assert.match(css, /\.density-mobile-editor-panel-body[^}]*overflow-y: auto/);
  assert.match(
    css,
    /\.bn-suggestion-menu \[data-position="right"\] \{ display: none;/,
  );
});

test("page entry fades and rises without moving the editor", () => {
  const rule = ruleFor(".page-entry");
  const duration = Number(
    rule.match(/animation: page-entry-rise (\d+)ms ease-out;/)?.[1],
  );
  assert.ok(
    duration > 0 && duration < 700,
    `Page entry should be shorter than marketing's 700ms; got ${duration}ms`,
  );

  const keyframeStart = css.indexOf("@keyframes page-entry-fade");
  const keyframeEnd = css.indexOf(
    "@media (prefers-reduced-motion: reduce) { .page-entry",
    keyframeStart,
  );
  assert.notEqual(keyframeStart, -1, "Missing page-entry keyframes");
  assert.notEqual(keyframeEnd, -1, "Missing page-entry reduced-motion rule");
  const keyframes = css.slice(keyframeStart, keyframeEnd);
  assert.match(
    keyframes,
    /@keyframes page-entry-fade \{ from \{ opacity: 0; \} to \{ opacity: 1; \} \}/,
  );
  assert.match(
    css,
    /\.page-entry:where\(\[data-entry-motion="editor"\]\) \{ animation-name: page-entry-fade; \}/,
  );
  assert.match(
    css,
    /\.page-entry:where\(\[data-entry-motion="marketing"\]\) \{ animation: none; \}/,
  );
  assert.match(
    css,
    /@keyframes page-entry-rise \{ from \{ opacity: 0; transform: translateY\(0\.5rem\);/,
  );
  assert.doesNotMatch(rule, /pointer-events|visibility|display:\s*none/);
});

test("page entry is removed when reduced motion is requested", () => {
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{ \.page-entry \{ animation: none; \} \}/,
  );
});

test("page entry keys off pathname, not in-page URL state", () => {
  const source = readSource("../components/web/PageEntry.tsx");
  assert.match(source, /usePathname\(\)/);
  assert.match(source, /key=\{pathname\}/);
  assert.doesNotMatch(source, /useSearchParams/);
});

test("marketing entrance animations opt out under reduced motion", () => {
  const files = [
    "../app/(public)/(marketing)/_components/HeroSection.tsx",
    "../app/(public)/(marketing)/_components/ShowcaseSection.tsx",
    "../app/(public)/(marketing)/_components/CapabilitiesSection.tsx",
    "../app/(public)/(marketing)/_components/ClosingCtaSection.tsx",
  ];

  for (const file of files) {
    const source = readSource(file);
    const entrances = source.match(/\banimate-in\b/g) ?? [];
    const motionSafe = source.match(/\bmotion-safe:animate-in\b/g) ?? [];
    assert.equal(
      motionSafe.length,
      entrances.length,
      `Every entrance in ${file} must use motion-safe:animate-in`,
    );
  }
});

test("landing stage indicator respects reduced motion", () => {
  const source = readSource(
    "../app/(public)/(marketing)/_components/ShowcaseSection.tsx",
  );
  assert.match(source, /prefers-reduced-motion/);
});

test("disabled controls and ghost buttons stay distinguishable", () => {
  const disabled = ruleFor('button:disabled, button[aria-disabled="true"]');
  assert.match(disabled, /color: var\(--muted-foreground\) !important;/);
  assert.match(disabled, /background-color: var\(--muted\) !important;/);
  assert.match(disabled, /border-color: var\(--input\) !important;/);

  const ghost = ruleFor(
    'button[data-variant="ghost"]:is(:disabled, [aria-disabled="true"])',
  );
  assert.match(ghost, /background-color: transparent !important;/);
  assert.match(ghost, /border-color: transparent !important;/);

  const editorGhost = ruleFor(
    '.bn-button:is(:disabled, [aria-disabled="true"])',
  );
  assert.match(editorGhost, /background-color: transparent !important;/);
  assert.match(editorGhost, /border-color: transparent !important;/);
});
