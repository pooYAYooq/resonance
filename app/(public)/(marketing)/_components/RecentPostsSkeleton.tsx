/**
 * Skeleton loading state for the Recent Posts section.
 *
 * Mirrors the dimensions and layout of the actual post cards for a
 * seamless Suspense transition.
 */

import { Skeleton } from "@/components/ui/skeleton";

export function RecentPostsSkeleton() {
  return (
    <section
      role="status"
      aria-label="Loading recent posts"
      className="py-16 bg-muted/5 border-y border-border"
    >
      <div className="max-w-7xl mx-auto w-full px-page-gutter md:px-page-gutter-md lg:px-page-gutter-lg">
        <div className="flex items-end justify-between mb-12">
          <div className="min-w-0 flex-1 space-y-4">
            <Skeleton className="h-10 w-64 max-w-full" />
            <Skeleton className="h-6 w-96 max-w-full" />
          </div>
          <Skeleton className="hidden sm:block h-10 w-32" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-subsection">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="surface-card flex flex-col gap-stack rounded-sm bg-card overflow-hidden"
            >
              <Skeleton className="h-56 w-full rounded-none" />
              <div className="px-card pb-card space-y-card-stack">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
              <div className="px-card pb-card flex items-center justify-between">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
