import type { ReactNode } from "react";
import { PageEntry } from "./PageEntry";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { PublicNavigationFocus } from "./PublicNavigationFocus";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar surface="public" />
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
