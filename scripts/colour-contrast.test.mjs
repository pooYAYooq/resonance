import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const css = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);
const theme = (selector, source = css) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const blocks = [
    ...source.matchAll(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, "g")),
  ];
  assert.ok(blocks.length, `Missing theme ${selector}`);
  return Object.fromEntries(
    blocks
      .flatMap((block) => [...block[1].matchAll(/--([\w-]+):\s*([^;]+);/g)])
      .map((m) => [m[1], m[2].trim()]),
  );
};
const luminance = (value) => {
  const hex = value?.match(/^#([\da-f]{6})$/i);
  if (hex) {
    const channels = [0, 2, 4]
      .map((i) => parseInt(hex[1].slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  const match = value?.match(/^oklch\(([^ ]+) ([^ ]+) ([^)]+)\)$/);
  assert.ok(match, `Unsupported colour: ${value}`);
  const [lightness, chroma, hue] = match.slice(1).map(Number);
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians),
    b = chroma * Math.sin(radians);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, Math.min(1, v)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
};
const ratio = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
};

test("semantic foregrounds and status labels meet normal text contrast in both themes", () => {
  for (const selector of [":root", ".dark"]) {
    const tokens = theme(selector);
    for (const [fg, bg] of [
      ["foreground", "background"],
      ["foreground", "card"],
      ["foreground", "popover"],
      ["foreground", "muted"],
      ["muted-foreground", "background"],
      ["muted-foreground", "card"],
      ["muted-foreground", "popover"],
      ["muted-foreground", "muted"],
      ["primary", "background"],
      ["primary", "card"],
      ["primary", "muted"],
      ["primary-foreground", "primary"],
      ["primary-foreground", "primary-hover"],
      ["primary-foreground", "primary-pressed"],
      ["secondary-foreground", "secondary"],
      ["accent-foreground", "accent"],
      ["destructive", "background"],
      ["destructive", "card"],
      ["destructive", "popover"],
      ["destructive", "muted"],
      ["destructive-foreground", "destructive-solid"],
      ["destructive-foreground", "destructive-solid-hover"],
      ["management-edit", "background"],
      ["management-edit", "card"],
      ["management-edit", "muted"],
    ]) {
      assert.ok(
        ratio(tokens[fg], tokens[bg]) >= 4.5,
        `${selector}: ${fg} on ${bg} is below 4.5:1`,
      );
    }
  }
});

test("essential boundaries and focus indicators meet UI contrast in both themes", () => {
  for (const selector of [":root", ".dark"]) {
    const tokens = theme(selector);
    for (const [fg, bg] of [
      ["input", "background"],
      ["input", "card"],
      ["input", "popover"],
      ["input", "muted"],
      ["input", "accent"],
      ["ring", "background"],
      ["ring", "card"],
      ["ring", "muted"],
    ]) {
      assert.ok(
        ratio(tokens[fg], tokens[bg]) >= 3,
        `${selector}: ${fg} on ${bg} is below 3:1`,
      );
    }
  }
});

test("theme tokens combine repeated blocks in source order", () => {
  for (const selector of [":root", ".dark"]) {
    assert.deepEqual(
      theme(
        selector,
        `${selector} { --surface-border: var(--border); }\n${selector} { --foreground: #111111; --background: #ffffff; }\n${selector} { --foreground: #222222; }`,
      ),
      {
        "surface-border": "var(--border)",
        foreground: "#222222",
        background: "#ffffff",
      },
    );
  }
});
