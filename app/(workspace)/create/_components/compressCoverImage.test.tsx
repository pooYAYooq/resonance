import { afterEach, describe, expect, it, vi } from "vitest";
import { compressCoverImage } from "./compressCoverImage";

function makeFile(size: number, name = "cover.png", type = "image/png") {
  return new File([new Uint8Array(size)], name, { type });
}

function stubBitmap(width: number, height: number) {
  const close = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width, height, close }) as unknown as ImageBitmap),
  );
  return { close };
}

function stubCanvas(blob: Blob | null) {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback, type) =>
      callback(
        blob === null ? null : new Blob([blob], { type: type ?? blob.type }),
      ),
  );
  return { drawImage };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("compressCoverImage", () => {
  it("returns the original when the browser cannot decode images", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    const file = makeFile(2 * 1024 * 1024);

    await expect(compressCoverImage(file)).resolves.toBe(file);
  });

  it("downscales and re-encodes an oversized cover", async () => {
    stubBitmap(3000, 2000);
    const { drawImage } = stubCanvas(
      new Blob(["compressed"], { type: "image/webp" }),
    );
    const file = makeFile(2 * 1024 * 1024);

    const result = await compressCoverImage(file);

    expect(result).not.toBe(file);
    expect(result.type).toBe("image/webp");
    expect(result.name).toBe("cover.webp");
    expect(result.size).toBeLessThan(file.size);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 1067);
  });

  it("keeps the original when compression makes the file larger", async () => {
    stubBitmap(3000, 2000);
    stubCanvas(
      new Blob([new Uint8Array(3 * 1024 * 1024)], { type: "image/webp" }),
    );
    const file = makeFile(2 * 1024 * 1024);

    await expect(compressCoverImage(file)).resolves.toBe(file);
  });

  it("keeps the original when the canvas cannot be created", async () => {
    stubBitmap(3000, 2000);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const file = makeFile(2 * 1024 * 1024);

    await expect(compressCoverImage(file)).resolves.toBe(file);
  });

  it("skips small covers that are already within the dimension limit", async () => {
    stubBitmap(800, 600);
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob");
    const file = makeFile(100 * 1024);

    await expect(compressCoverImage(file)).resolves.toBe(file);
    expect(toBlob).not.toHaveBeenCalled();
  });
});
