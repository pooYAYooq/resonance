"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useConvexAuth } from "convex/react";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { buildAuthHref, getCurrentReturnTo } from "@/lib/auth-return";
import { Navbar } from "@/components/web/Navbar";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import { WorkspacePreviewProvider } from "./WorkspacePreviewContext";
import { useOptionalAuthoringExit } from "@/components/web/AuthoringExitProvider";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  const isSigningOut = useOptionalAuthoringExit()?.isSigningOut ?? false;
  const [isPreview, setIsPreview] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const navbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const navbar = navbarRef.current;
    if (!shell || !navbar) return;

    const measure = () => {
      shell.style.setProperty(
        "--workspace-navbar-height",
        `${navbar.getBoundingClientRect().height}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(navbar);
    return () => {
      observer.disconnect();
      shell.style.removeProperty("--workspace-navbar-height");
    };
  }, [isPreview, isLoading, isAuthenticated]);

  useEffect(() => {
    if (!isSigningOut && !isLoading && !isAuthenticated) {
      router.push(buildAuthHref("/auth/login", getCurrentReturnTo()));
    }
  }, [isAuthenticated, isLoading, isSigningOut, router]);

  if (!isSigningOut && (isLoading || !isAuthenticated)) {
    return (
      <div
        className="flex justify-center py-12"
        role="status"
        aria-label="Loading workspace"
      >
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <WorkspacePreviewProvider value={{ isPreview, setIsPreview }}>
      {isSigningOut && (
        <div
          className="flex justify-center py-12"
          role="status"
          aria-label="Signing out"
        >
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}
      <div
        ref={shellRef}
        hidden={isSigningOut}
        inert={isSigningOut}
        style={isSigningOut ? { display: "none" } : undefined}
        className={isPreview ? "min-h-screen" : "flex min-h-screen"}
      >
        {!isPreview && <WorkspaceSidebar />}
        <div className="flex min-w-0 flex-1 flex-col">
          {!isPreview && (
            <div ref={navbarRef} className="sticky top-0 z-20 md:hidden">
              <Navbar surface="workspace" />
            </div>
          )}
          <main className="flex flex-1 flex-col">{children}</main>
        </div>
      </div>
    </WorkspacePreviewProvider>
  );
}
