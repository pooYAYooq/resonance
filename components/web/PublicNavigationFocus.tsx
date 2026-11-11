"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { focusAfterNavigationMenus } from "./navigation-focus";

/** Focus the current destination once, without tracking subsequent content. */
export function PublicNavigationFocus() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const conversation = /^\/blog\/[^/]+\/comments\/([^/]+)\/?$/.exec(
      pathname ?? "",
    );
    const initial = previous.current === null;
    if (previous.current === pathname && !initial) return;
    previous.current = pathname;
    if ((initial && !conversation) || window.location.hash) return;

    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    let comment: HTMLElement | null = null;
    if (conversation) {
      try {
        comment = document.getElementById(
          `comment-${decodeURIComponent(conversation[1])}`,
        );
      } catch {
        // A malformed route has no matching selected comment.
      }
    }
    const target =
      (comment && main.contains(comment) ? comment : null) ??
      (conversation
        ? main.querySelector<HTMLElement>("[data-destination-heading]")
        : null) ??
      main.querySelector<HTMLElement>("h1") ??
      main;
    return focusAfterNavigationMenus(() => {
      if (!target.isConnected) return;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  }, [pathname]);
  return null;
}
