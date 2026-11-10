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

import { AuthCTA } from "@/components/web/AuthCTA";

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

        <div className="relative z-10">
          <p className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 fill-mode-both type-supporting uppercase tracking-widest text-muted-foreground font-medium mb-stack">
            Write · Share · Connect
          </p>
          <h1 className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 delay-150 fill-mode-both text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight mb-subsection">
            Where ideas
            <br />
            find their echo
          </h1>
          <p className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 delay-300 fill-mode-both type-lead text-muted-foreground max-w-[50ch]">
            A space for thoughtful writing, sharing ideas, and engaging with a
            community of curious minds.
          </p>
          <AuthCTA className="mt-section motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 delay-500 fill-mode-both" />
        </div>
      </div>
    </section>
  );
}
