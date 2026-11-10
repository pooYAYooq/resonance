"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Animate page content when its route changes, leaving shared navigation stable. */
export function PageEntry({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <div
      key={pathname}
      className={cn("page-entry", className)}
      data-page-entry="true"
      data-entry-motion={
        pathname === "/"
          ? "marketing"
          : pathname === "/create"
            ? "editor"
            : "page"
      }
    >
      {children}
    </div>
  );
}
