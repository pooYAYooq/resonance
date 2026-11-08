import Link from "next/link";
import { X } from "lucide-react";
import { fetchAuthQuery } from "@/lib/auth-server";
import { api } from "@/convex/_generated/api";
import { isCanonicalPostTag, type PostTag } from "@/lib/constants/post-tags";
import {
  buildDiscoverLatestLink,
  buildDiscoverTopicLink,
  type DiscoverMode,
} from "@/lib/discover";
import { orderBlogTopics, type BlogTopic } from "@/lib/blog-topics";

type CanonicalTopic = Omit<BlogTopic, "tag"> & { tag: PostTag };

interface DiscoverTopicsProps {
  mode?: DiscoverMode;
  topics?: BlogTopic[];
}

// Topics owns the secondary rail and keeps every link on the canonical topic route.
export async function DiscoverTopics({
  mode,
  topics,
}: DiscoverTopicsProps = {}) {
  const resolvedTopics =
    topics ?? (await fetchAuthQuery(api.discover.getTopics, {}));
  const activeTag = mode?.mode === "topic" ? mode.tag : undefined;
  const orderedTopics = orderBlogTopics(
    resolvedTopics.filter((topic): topic is CanonicalTopic =>
      isCanonicalPostTag(topic.tag),
    ),
  );

  if (orderedTopics.length === 0) {
    return (
      <aside
        aria-labelledby="discover-topics-heading"
        className="border p-panel"
      >
        <h2 id="discover-topics-heading" className="type-section-title">
          Topics
        </h2>
        <p className="mt-3 type-supporting text-muted-foreground">
          No topics available yet.
        </p>
        <Link
          href={`${buildDiscoverLatestLink()}#blog-results`}
          className="mt-4 inline-block type-control text-foreground underline underline-offset-4 hover:text-primary"
        >
          Browse all posts
        </Link>
      </aside>
    );
  }

  return (
    <aside aria-labelledby="discover-topics-heading" className="border p-panel">
      <h2 id="discover-topics-heading" className="type-section-title">
        Topics
      </h2>
      <ul className="mt-stack grid grid-cols-2 gap-x-subsection gap-y-3 xl:grid-cols-1">
        {orderedTopics.map(({ tag, publishedCount }) => (
          <li key={tag} className="flex items-center justify-between gap-3">
            <Link
              href={`${buildDiscoverTopicLink(tag)}#blog-results`}
              aria-current={tag === activeTag ? "page" : undefined}
              className={
                tag === activeTag
                  ? "font-medium text-foreground underline decoration-border decoration-1 underline-offset-4 hover:decoration-primary"
                  : "font-light hover:underline hover:decoration-primary"
              }
            >
              {tag}
            </Link>
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {publishedCount} {publishedCount === 1 ? "post" : "posts"}
              </span>
              {tag === activeTag ? (
                <Link
                  href={`${buildDiscoverLatestLink()}#blog-results`}
                  aria-label="Clear topic"
                  className="density-target density-icon-standard flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="flex size-6 items-center justify-center rounded-full bg-muted">
                    <X
                      aria-hidden="true"
                      className="size-3.5"
                      strokeWidth={2.5}
                    />
                  </span>
                </Link>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
