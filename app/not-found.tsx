import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SiteContent, SiteShell } from "@/components/web/SiteShell";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <SiteShell>
      <SiteContent footer="compact">
        <div className="py-10 sm:py-16">
          <div className="relative overflow-hidden border border-border/60 bg-gradient-to-br from-muted/40 via-background to-muted/20 px-6 py-16 text-center sm:px-12 sm:py-24">
            <div className="relative mx-auto flex max-w-xl flex-col items-center">
              <p
                aria-hidden="true"
                className="select-none text-[clamp(6rem,22vw,13rem)] leading-none font-semibold tracking-tighter text-primary/15"
              >
                404
              </p>
              <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
                Off the beaten path
              </p>
              <h1 className="type-page-title mb-4">Page not found</h1>
              <p className="mb-8 max-w-md leading-relaxed text-muted-foreground">
                This page may have moved or the link may be incorrect. There are
                plenty of stories still waiting for you.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/blog"
                  className={cn(buttonVariants(), "density-target")}
                >
                  Explore the blog
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link
                  href="/"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "density-target",
                  )}
                >
                  Go home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </SiteContent>
    </SiteShell>
  );
}
