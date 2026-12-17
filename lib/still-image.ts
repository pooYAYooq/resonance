// Some decoders (including Sharp for APNG) silently read just the first frame.
export function assertStillImage(bytes: Uint8Array, mime: string) {
  // Animation control chunks precede the first frame.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (mime === "image/png" || mime === "image/webp") {
    const webp = mime === "image/webp";
    for (let i = webp ? 12 : 8; i + 8 <= bytes.length; ) {
      const offset = webp ? i : i + 4;
      const tag = String.fromCharCode(...bytes.subarray(offset, offset + 4));
      if (tag === "acTL" || tag === "ANIM" || tag === "ANMF") throw Error();
      if (tag === "IDAT" || tag === "VP8 " || tag === "VP8L") break;
      const length = view.getUint32(webp ? i + 4 : i, webp);
      i += webp ? 8 + length + (length % 2) : 12 + length;
    }
  }
}
