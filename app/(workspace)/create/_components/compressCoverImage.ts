const MAX_COVER_DIMENSION = 1600;
const COVER_QUALITY = 0.82;
const SKIP_COMPRESSION_BELOW_BYTES = 300 * 1024;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function withExtension(name: string, type: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "cover";
  switch (type) {
    case "image/webp":
      return `${base}.webp`;
    case "image/jpeg":
      return `${base}.jpg`;
    case "image/png":
      return `${base}.png`;
    default:
      return name;
  }
}

/**
 * Shrinks a cover before upload so the deployment does not serve multi-megabyte
 * originals through every responsive image variant. Returns the original file
 * when the browser cannot decode or re-encode it, or when compression would
 * make it larger.
 */
export async function compressCoverImage(file: File): Promise<File> {
  if (
    typeof createImageBitmap !== "function" ||
    !file.type.startsWith("image/")
  ) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const longestSide = Math.max(bitmap.width, bitmap.height);
    const scale =
      longestSide > MAX_COVER_DIMENSION ? MAX_COVER_DIMENSION / longestSide : 1;

    if (scale === 1 && file.size <= SKIP_COMPRESSION_BELOW_BYTES) {
      bitmap.close?.();
      return file;
    }

    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close?.();
      return file;
    }

    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await canvasToBlob(canvas, "image/webp", COVER_QUALITY);
    if (!blob || blob.size >= file.size) return file;

    return new File([blob], withExtension(file.name, blob.type), {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
