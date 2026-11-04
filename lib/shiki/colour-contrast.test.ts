import { describe, expect, it } from "vitest";
import { highlightCode } from "./highlight-code";

function luminance(hex: string) {
  const match = /^#([\da-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Unsupported syntax colour: ${hex}`);
  const values = [0, 2, 4]
    .map((i) => parseInt(match[1].slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("code syntax readability", () => {
  for (const [language, code] of [
    ["typescript", '// greet\nconst value: number = 42; console.log("hello");'],
    ["json", '{ "value": 42, "enabled": true }'],
    ["html", '<!-- greeting --><p class="note">Hello</p>'],
    ["bash", '# say hello\necho "hello"'],
  ]) {
    it(`${language} tokens meet 4.5:1 on the code surface`, async () => {
      const lines = await highlightCode(code, language);
      expect(lines).not.toBeNull();
      for (const token of lines!.flat().filter((t) => t.content.trim())) {
        for (const [color, surface] of [
          [token.lightColor, "#e2e2e2"],
          [token.darkColor, "#2a2a2a"],
        ]) {
          expect(
            contrast(color, surface),
            `${language}: ${JSON.stringify(token.content)} ${color} on ${surface}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});
