/**
 * Community stats section for the Resonance landing page.
 *
 * Renders as a React Server Component. Displays key platform metrics
 * in a horizontal layout with large numbers and descriptive labels.
 *
 * Fetches the live total post count from Convex.
 */

import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";

export async function StatsSection() {
  const totalPosts = await fetchQuery(api.posts.countPosts, {});

  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto w-full px-page-gutter md:px-page-gutter-md lg:px-page-gutter-lg">
        <div className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 fill-mode-both border border-border/50 bg-gradient-to-br from-muted/20 via-muted/10 to-muted/5 p-8 sm:p-12 lg:p-16">
          <div className="text-center mb-section md:mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-stack break-words">
              A growing community
            </h2>
            <p className="type-lead text-muted-foreground max-w-[50ch] mx-auto break-words">
              Join writers and readers building something meaningful together.
            </p>
          </div>

          <div className="grid grid-cols-1 place-items-center">
            <div className="motion-safe:animate-in fade-in-0 slide-in-from-bottom-4 duration-700 fill-mode-both text-center">
              <div className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-primary mb-stack-tight">
                {totalPosts}
              </div>
              <div className="type-supporting text-muted-foreground uppercase tracking-widest font-medium">
                Published Posts
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
