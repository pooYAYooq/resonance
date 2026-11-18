"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useConvexAuth } from "convex/react";
import { cn } from "@/lib/utils";

/**
 * Auth-aware call-to-action button.
 *
 * Shows "Write a Post" when authenticated and the caller's label otherwise.
 * The anonymous destination defaults to login and can be overridden for
 * surfaces that should lead with sign-up.
 */
export function AuthCTA({
  className,
  href = "/auth/login",
  label = "Get Started",
}: {
  className?: string;
  href?: string;
  label?: string;
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();

  if (isLoading) {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <div className="h-10 w-32 bg-muted/50 rounded-md animate-pulse" />
      </div>
    );
  }

  return (
    <div className={cn(className)}>
      {isAuthenticated ? (
        <Button asChild>
          <Link href="/create">Write a Post</Link>
        </Button>
      ) : (
        <Button asChild>
          <Link href={href}>{label}</Link>
        </Button>
      )}
    </div>
  );
}
