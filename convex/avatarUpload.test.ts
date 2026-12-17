// @vitest-environment node
import { it, expect } from "vitest";
import sharp from "sharp";
import { validateAvatar } from "./avatarUpload";

it("decodes the entire square photo before storage", async () => {
  const make = async (width: number, height: number) =>
    new Uint8Array(
      await sharp({ create: { width, height, channels: 4, background: "red" } })
        .png()
        .toBuffer(),
    ).buffer;
  const square = await make(512, 512);
  await expect(validateAvatar(square)).resolves.toBe("image/png");
  for (const bytes of [
    square.slice(0, 60),
    await make(513, 513),
    await make(300, 200),
    new ArrayBuffer(1048577),
  ])
    await expect(validateAvatar(bytes)).rejects.toThrow(
      /Invalid profile photo/,
    );
});

it("rejects animated PNGs even when the decoder reads only the first frame", async () => {
  // Two frames of 2 x 2 pixels, red then blue.
  const bytes = Uint8Array.from(
    atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAACAAAAAgAAAAAAAAAAAAEAAAAA5cNZ1gAAAAlwSFlzAAAD6AAAA+gBtXtSawAAABFJREFUCJlj+M/A8B+EGWAMAEfKB/l5tH3SAAAAGmZjVEwAAAABAAAAAgAAAAIAAAAAAAAAAAABAAAAAH6wswIAAAAUZmRBVAAAAAIImWNgYPj/H4KhDAA/0gf5OuHM3wAAAABJRU5ErkJggg==",
    ),
    (c) => c.charCodeAt(0),
  ).buffer;
  for (const source of [false, true])
    await expect(validateAvatar(bytes, source)).rejects.toThrow(
      /Invalid profile photo/,
    );
});
