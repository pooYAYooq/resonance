"use client";
import { useHydrated } from "@/lib/use-hydrated";

/** Match SSR during hydration, then display the reader's local timezone. */
export function CommentTimestamp({ createdAt }: { createdAt: number }) {
  const hydrated = useHydrated();
  const timeZone = hydrated ? undefined : "UTC";
  const date = new Date(createdAt);
  return (
    <time
      dateTime={date.toISOString()}
      className="type-supporting text-muted-foreground ml-auto"
    >
      {date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone,
      })}
      {" at "}
      {date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone,
      })}
    </time>
  );
}
