"use client";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { Pencil, Upload, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const gap = 12,
  margin = 16;
type Placement = "left" | "right" | "sheet";

export function PhotoActions({
  children,
  custom,
  edit,
  pick,
  remove,
}: {
  children: ReactElement;
  custom: boolean;
  edit: () => void;
  pick: () => void;
  remove: () => void;
}) {
  const [side, setSide] = useState<Placement>("right");
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const [editRequested, setEditRequested] = useState(false);
  useLayoutEffect(() => {
    const element = anchor.current!,
      sizer = measure.current!;
    function update() {
      const { left, right } = element.getBoundingClientRect();
      const width = sizer.getBoundingClientRect().width;
      if (!width) return;
      const needed = width + gap + margin;
      const viewport = window.visualViewport;
      const start = viewport?.offsetLeft ?? 0;
      const end = Math.min(
        // The stable scrollbar gutter is included in the root client width.
        document.body.getBoundingClientRect().right,
        start + (viewport?.width ?? window.innerWidth),
      );
      setSide(
        end - right >= needed
          ? "right"
          : left - start >= needed
            ? "left"
            : "sheet",
      );
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    observer.observe(element);
    observer.observe(sizer);
    observer.observe(element.parentElement!);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, []);

  const actions: {
    label: string;
    Icon: typeof Pencil;
    run: () => void;
    destructive?: boolean;
  }[] = [
    ...(custom
      ? [
          {
            label: "Edit photo",
            Icon: Pencil,
            run: () => {
              setEditRequested(true);
            },
          },
        ]
      : []),
    {
      label: custom ? "Replace photo" : "Upload photo",
      Icon: Upload,
      run: pick,
    },
    ...(custom
      ? [
          {
            label: "Remove photo",
            Icon: Trash2,
            run: remove,
            destructive: true,
          },
        ]
      : []),
  ];
  // Let Radix finish restoring focus before opening a modal cropper.
  function closed(event: Event) {
    if (open) {
      event.preventDefault();
      return;
    }
    if (editRequested) {
      setEditRequested(false);
      requestAnimationFrame(() => edit());
    }
  }
  return (
    <div ref={anchor} className="relative mb-3 flex w-fit">
      <span
        aria-hidden
        ref={measure}
        className="invisible pointer-events-none fixed top-0 left-0 w-48"
      />
      {side === "sheet" ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>{children}</SheetTrigger>
          <SheetContent
            data-photo-sheet=""
            side="bottom"
            aria-describedby={undefined}
            showCloseButton={false}
            onCloseAutoFocus={closed}
            className="max-h-[90dvh] gap-1 overflow-y-auto rounded-t-2xl px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] duration-150 motion-reduce:animate-none! motion-reduce:transition-none"
          >
            <SheetTitle className="mb-2 text-center">Profile photo</SheetTitle>
            {actions.map(({ label, Icon, run, destructive }) => (
              <div key={label}>
                {destructive && <Separator className="my-1" />}
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className={
                      "h-12 w-full justify-start gap-3 " +
                      (destructive
                        ? "text-destructive hover:text-destructive"
                        : "")
                    }
                    onClick={run}
                  >
                    <Icon />
                    {label}
                  </Button>
                </SheetClose>
              </div>
            ))}
            <SheetClose asChild>
              <Button type="button" variant="outline" className="mt-2 h-12">
                Cancel
              </Button>
            </SheetClose>
          </SheetContent>
        </Sheet>
      ) : (
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
          <DropdownMenuContent
            side={side}
            align="start"
            sideOffset={gap}
            collisionPadding={margin}
            onCloseAutoFocus={closed}
            className="w-48 motion-reduce:animate-none! [&_[role=menuitem]]:min-h-11"
          >
            {actions.map(({ label, Icon, run, destructive }) => (
              <div key={label}>
                {destructive && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  variant={destructive ? "destructive" : "default"}
                  onSelect={run}
                >
                  <Icon />
                  {label}
                </DropdownMenuItem>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
