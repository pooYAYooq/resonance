import type { ReactNode } from "react";
import { PageEntry } from "./PageEntry";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PublicNavigationFocus } from "./PublicNavigationFocus";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar surface="public" />
      <div className="border-b border-border/70 bg-muted/40">
        <p className="mx-auto w-full max-w-7xl px-3 py-2 text-center text-xs leading-relaxed text-muted-foreground sm:px-4 md:px-6 lg:px-8">
          <span className="font-medium text-foreground">Demo community:</span>{" "}
          all profiles, posts, comments, and interactions are fictional sample
          content.
        </p>
      </div>
      <PublicNavigationFocus />
      {children}
    </div>
  );
}

export function SiteContent({
  children,
  footer,
}: {
  children: ReactNode;
  footer: "compact" | "marketing";
}) {
  return (
    <>
      <main className="w-full flex-1 max-w-7xl mx-auto px-page-gutter md:px-page-gutter-md lg:px-page-gutter-lg">
        <PageEntry>{children}</PageEntry>
      </main>
      <Footer variant={footer} />
    </>
  );
}
