import { Skeleton } from "@/components/ui/skeleton";

/** Preserve the approximate shape of workspace content while its data loads. */
export function WorkspaceLoading({
  label,
  variant = "rows",
}: {
  label: string;
  variant?: "rows" | "cards" | "metrics";
}) {
  return (
    <div role="status" aria-label={label}>
      <div
        aria-hidden="true"
        className={
          variant === "rows"
            ? "space-y-3"
            : variant === "metrics"
              ? "grid grid-cols-1 gap-stack sm:grid-cols-2 xl:grid-cols-4"
              : "grid grid-cols-1 gap-stack sm:grid-cols-2 lg:grid-cols-3"
        }
      >
        {Array.from({ length: variant === "metrics" ? 4 : 3 }, (_, item) => (
          <div
            key={item}
            className="rounded-sm border border-border bg-card p-4"
          >
            {variant === "cards" && (
              <Skeleton className="mb-4 aspect-video w-full motion-reduce:animate-none" />
            )}
            <Skeleton className="h-5 w-2/5 motion-reduce:animate-none" />
            <Skeleton className="mt-3 h-4 w-3/4 motion-reduce:animate-none" />
            {variant === "rows" && (
              <Skeleton className="mt-3 h-4 w-1/3 motion-reduce:animate-none" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
