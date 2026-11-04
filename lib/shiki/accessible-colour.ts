/** Adjust a GitHub syntax colour only as much as needed on a neutral code surface. */
const cache = new Map<string, string>();

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((value) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function accessibleSyntaxColour(color: string, theme: "light" | "dark") {
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match) return color;
  const key = `${theme}:${color.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const source = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  const background = luminance(
    theme === "light" ? [226, 226, 226] : [42, 42, 42],
  );
  const ratio = (channels: number[]) => {
    const foreground = luminance(channels);
    return (
      (Math.max(foreground, background) + 0.05) /
      (Math.min(foreground, background) + 0.05)
    );
  };
  if (ratio(source) >= 4.5) return color;
  const target = theme === "light" ? 0 : 255;
  let lower = 0;
  let upper = 1;
  for (let i = 0; i < 16; i++) {
    const middle = (lower + upper) / 2;
    const mixed = source.map((channel) =>
      Math.round(channel + (target - channel) * middle),
    );
    if (ratio(mixed) >= 4.5) upper = middle;
    else lower = middle;
  }
  const result = `#${source
    .map((channel) =>
      Math.round(channel + (target - channel) * upper)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
  cache.set(key, result);
  return result;
}
