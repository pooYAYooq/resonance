import { assertStillImage } from "./still-image";
import { imageSize } from "image-size";
type Area = { x: number; y: number; width: number; height: number };
function encode(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Encoding failed"))),
      type,
      0.85,
    ),
  );
}
async function decodeImage(file: File) {
  if (
    file.size > 10 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { type, width, height } = imageSize(bytes);
  if (
    file.type !== "image/" + (type === "jpg" ? "jpeg" : type) ||
    width * height > 32000000
  )
    throw Error();
  assertStillImage(bytes, file.type);
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const canvas = document.createElement("canvas");
  try {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
    return canvas;
  } catch (error) {
    canvas.width = 0;
    throw error;
  } finally {
    bitmap.close();
  }
}
export async function prepareImage(file: File) {
  const canvas = await decodeImage(file);
  try {
    const url = URL.createObjectURL(await encode(canvas, "image/png"));
    return {
      url,
      canvas,
      dispose() {
        URL.revokeObjectURL(url);
        canvas.width = 0;
      },
    };
  } catch (error) {
    canvas.width = 0;
    throw error;
  }
}
export async function exportCrop(
  source: HTMLCanvasElement,
  area: Area,
  maxEdge: number,
) {
  const scale = Math.min(1, maxEdge / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(
      source,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    let blob = await encode(canvas, "image/webp");
    if (blob.type !== "image/webp") {
      const transparent = ctx
        .getImageData(0, 0, canvas.width, canvas.height)
        .data.some((v, i) => i % 4 === 3 && v < 255);
      blob = await encode(canvas, transparent ? "image/png" : "image/jpeg");
    }
    const ext = new Map([
      ["image/webp", "webp"],
      ["image/jpeg", "jpg"],
      ["image/png", "png"],
    ]).get(blob.type);
    if (!ext) throw Error();
    return new File([blob], "crop." + ext, { type: blob.type });
  } finally {
    canvas.width = 0;
  }
}

// Encode the whole oriented frame once. Re-edits always reuse these bytes.
export async function optimizeSource(file: File) {
  const canvas = await decodeImage(file);
  try {
    const { width, height } = canvas;
    for (const edge of [2048, 1600, 1280, 1024, 800, 640, 384]) {
      const candidate = await exportCrop(
        canvas,
        { x: 0, y: 0, width, height },
        edge,
      );
      if (candidate.size <= 768 * 1024) return candidate;
    }
    throw Error("Photo too large");
  } finally {
    canvas.width = 0;
  }
}
