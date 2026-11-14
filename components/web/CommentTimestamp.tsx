"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatCommentTime, formatPostDate } from "@/lib/relative-time";
import { useHydrated } from "@/lib/use-hydrated";

/**
 * Renders a comment timestamp. The visible value is relative after hydration;
 * the full local timestamp stays available to pointer and assistive users.
 * On the article surface, passing `href` makes the timestamp the permalink.
 */
export function CommentTimestamp({
  createdAt,
  href,
}: {
  createdAt: number;
  href?: string;
}) {
  const hydrated = useHydrated();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!hydrated) return;
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, [hydrated]);

  const date = new Date(createdAt);
  const timeZone = hydrated ? undefined : "UTC";
  const fullLabel = date.toLocaleString("en-US", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone,
  });
  const relative = formatCommentTime(createdAt, now);
  const text = hydrated
    ? relative === "just now"
      ? "Just now"
      : relative
    : formatPostDate(createdAt);
  const time = (
    <time
      dateTime={date.toISOString()}
      title={fullLabel}
      aria-label={fullLabel}
    >
      {text}
    </time>
  );

  if (!href) {
    return (
      <span className="type-supporting text-muted-foreground">{time}</span>
    );
  }

  return (
    <Link
      href={href}
      className="type-supporting text-muted-foreground hover:underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
    >
      {time}
    </Link>
  );
}
