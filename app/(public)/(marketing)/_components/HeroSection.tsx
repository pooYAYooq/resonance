/**
 * Hero section for the Resonance landing page.
 *
 * Renders as a React Server Component. Features a gradient background with
 * decorative blur elements, a bold headline, tagline, and auth-aware CTA
 * buttons via the existing `AuthCTA` client component.
 *
 * Entrance animations use `tw-animate-css` utilities with staggered delays
 * on child elements.
 */

import { GuestButton } from "@/components/web/GuestButton";
import { AuthCTA } from "@/components/web/AuthCTA";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export function HeroSection() {
  return (
    <section className="py-16">
      <div
        data-marketing-hero
        className="relative border border-border/50 bg-gradient-to-br from-muted/20 via-muted/10 to-muted/5 p-8 sm:p-12 lg:p-16 overflow-hidden"
      >
        {/* Decorative ambient blobs */}
        <div className="absolute -top-100 -right-50 w-20 h-240 bg-foreground/3 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-foreground/2 rounded-full blur-3xl" />

        <div className="relative z-10 grid items-end gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
          <div>
            <h1 className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both max-w-[13ch] text-[clamp(2.5rem,12vw,4.5rem)] leading-[.98] font-extrabold tracking-tight">
              Write something that stays with people.
            </h1>
          </div>
          <div>
            <p className="type-lead text-muted-foreground max-w-[38ch]">
              A publishing platform for writing that deserves more than a
              timeline.
            </p>
            <div className="mt-subsection flex flex-wrap items-center gap-actions">
              <AuthCTA label="Start writing" href="/auth/sign-up" />
              <Button variant="outline" asChild>
                <Link href="/blog">Read the Blog</Link>
              </Button>
              <GuestButton />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
