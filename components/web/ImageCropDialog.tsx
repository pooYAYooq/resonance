"use client";
import Cropper, { type Area } from "react-easy-crop";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { prepareImage, exportCrop, optimizeSource } from "@/lib/image-crop";
type Props = {
  file: File;
  title: string;
  aspect: number;
  round?: boolean;
  maxEdge: number;
  onCancel: () => void;
  initialFraming?: Area;
  retainSource?: boolean;
  onConfirm: (file: File, original: File, framing: Area) => void;
};
export default function ImageCropDialog({
  file,
  title,
  aspect,
  round,
  maxEdge,
  initialFraming,
  retainSource,
  onCancel,
  onConfirm,
}: Props) {
  const original = useRef(file);
  const framing = useRef<Area>(
    initialFraming ?? { x: 0, y: 0, width: 100, height: 100 },
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] =
    useState<Awaited<ReturnType<typeof prepareImage>>>();
  const [crop, setCrop] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState(file);
  if (selection !== file) {
    setSelection(file);
    setSource(undefined);
    setArea(undefined);
    setBusy(false);
    setError("");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  }
  const active = useRef<File | null>(null);
  useEffect(() => {
    const node = dialog.current!;
    const previousFocus = document.activeElement;
    node.showModal();
    active.current = file;
    let disposed = false,
      release: (() => void) | undefined;
    (retainSource && !initialFraming
      ? optimizeSource(file)
      : Promise.resolve(file)
    )
      .then((input) => {
        if (disposed) throw Error();
        original.current = input;
        return prepareImage(input);
      })
      .then((image) => {
        if (disposed) return image.dispose();
        release = image.dispose;
        setSource(image);
      })
      .catch(() => {
        if (!disposed)
          setError(
            "Choose a still JPEG, PNG or WebP up to 10 MiB and 32 megapixels.",
          );
      });
    return () => {
      disposed = true;
      active.current = null;
      release?.();
      node.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [file, initialFraming, retainSource]);
  async function confirm() {
    if (!source || !area) return;
    const confirmedFraming = framing.current;
    setBusy(true);
    try {
      const result = await exportCrop(source.canvas, area, maxEdge);
      if (active.current === file)
        onConfirm(result, original.current, confirmedFraming);
    } catch {
      if (active.current === file) {
        setError("Could not crop this image. Try another photo.");
        setBusy(false);
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="crop-title"
      aria-describedby="crop-help"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg overscroll-contain rounded-2xl border bg-background p-4 text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:p-6 [&_button]:min-h-11 [&_button]:min-w-11 [&_button]:rounded-xl [&_button]:px-3 [&_button]:font-medium [&_button]:transition-colors [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-ring"
    >
      <h2 id="crop-title" className="text-xl font-semibold">
        {title}
      </h2>
      <p id="crop-help" className="mt-1 mb-5 text-sm text-muted-foreground">
        Drag or use arrow keys to position your photo. Pinch or use the slider
        to zoom.
      </p>
      {!source && !error && (
        <p role="status" className="py-12 text-center text-muted-foreground">
          Preparing photo…
        </p>
      )}
      {source && (
        <>
          <div className="relative h-[min(45dvh,26rem)] touch-none overflow-hidden rounded-xl bg-zinc-950">
            <Cropper
              image={source.url}
              initialCroppedAreaPercentages={initialFraming}
              cropperProps={{
                role: "group",
                "aria-label": "Photo position",
                "aria-describedby": "crop-help",
              }}
              mediaProps={{ alt: "" }}
              showGrid={false}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              cropShape={round ? "round" : "rect"}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropAreaChange={(percent, pixels) => {
                framing.current = percent;
                setArea(pixels);
              }}
              classes={{
                cropAreaClassName:
                  "!border-2 !border-white/90 !shadow-[0_0_0_9999px_rgba(0,0,0,0.62)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              }}
            />
          </div>
          <div className="my-4 flex items-center gap-1 text-sm [&_button]:hover:bg-muted">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom(Math.max(1, zoom - 0.1))}
            >
              <Minus size={18} />
            </button>
            <input
              className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
              aria-label="Zoom"
              type="range"
              min="1"
              max="3"
              step=".01"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            />
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom(Math.min(3, zoom + 0.1))}
            >
              <Plus size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setCrop({ x: 0, y: 0 });
              }}
            >
              <span className="flex items-center gap-1">
                <RotateCcw size={15} />
                Reset
              </span>
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="mt-4 flex justify-end gap-2 border-t pt-4 text-sm">
        <button className="hover:bg-muted" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          disabled={busy || !area}
          onClick={confirm}
        >
          {busy ? "Preparing…" : "Use photo"}
        </button>
      </div>
    </dialog>
  );
}
