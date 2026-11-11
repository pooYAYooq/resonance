"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NotificationsList } from "@/app/(workspace)/dashboard/notifications/_components/NotificationsList";
import { ArrowLeft, Bell } from "lucide-react";
import { hasOutsideFocus } from "./sheet-focus";

/** Auth-only inbox. Opening it never navigates or marks notifications read. */
export function NotificationBell() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const [open, setOpen] = useState(false);
  const navigating = useRef(false);
  const outsideDismissal = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      navigating.current = true;
      const timer = setTimeout(() => setOpen(false), 0);
      return () => clearTimeout(timer);
    }
  }, [pathname]);
  const unread = useQuery(
    api.notifications.getUnreadCount,
    !isLoading && isAuthenticated ? {} : "skip",
  );

  if (!isAuthenticated || isLoading) return null;

  const count = unread ?? 0;
  const label = count > 0 ? `Notifications, ${count} unread` : "Notifications";

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          navigating.current = false;
          outsideDismissal.current = false;
        }
        setOpen(nextOpen);
      }}
    >
      <SheetTrigger asChild>
        <Button
          ref={triggerRef}
          variant="outline"
          size="icon"
          className="density-navbar-bell relative size-[36px] bg-transparent dark:bg-transparent"
          aria-label={label}
        >
          <Bell className="size-[16px]" />
          {count > 0 && (
            <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-semibold leading-none">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent
        data-navigation-menu=""
        data-notification-drawer=""
        ref={contentRef}
        side="right"
        showCloseButton={false}
        aria-describedby={undefined}
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-[48rem]"
        onPointerDownOutside={() => {
          outsideDismissal.current = true;
        }}
        onCloseAutoFocus={(event) => {
          // Destination links manage their own scroll/focus; closing normally
          // returns focus to the bell without moving the underlying page.
          event.preventDefault();
          if (
            !navigating.current &&
            !(outsideDismissal.current && hasOutsideFocus(contentRef.current))
          )
            triggerRef.current?.focus({ preventScroll: true });
          outsideDismissal.current = false;
        }}
      >
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6"
          // Let the link prepare navigation before closing the drawer. Its
          // destination uses normal routing; capture-phase close loses the link.
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            const target = event.target;
            const link =
              target instanceof Element
                ? target.closest<HTMLAnchorElement>("a[href]")
                : null;
            if (
              !link ||
              link.hasAttribute("download") ||
              (link.getAttribute("target") &&
                link.getAttribute("target") !== "_self")
            )
              return;
            const destination = new URL(link.href, window.location.href);
            navigating.current =
              destination.origin !== window.location.origin ||
              destination.pathname !== pathname;
            setOpen(false);
          }}
        >
          {open && (
            <NotificationsList
              header={
                <>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="density-target density-icon-standard"
                    aria-label="Close notifications"
                    onClick={() => setOpen(false)}
                  >
                    <ArrowLeft aria-hidden="true" className="size-6" />
                  </Button>
                  <SheetTitle className="type-section-title">
                    Notifications
                  </SheetTitle>
                </>
              }
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
