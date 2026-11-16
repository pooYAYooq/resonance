"use client";

import Link from "next/link";
import {
  useConvexAuth,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import { Bookmark, MessageCircle, PenLine, Plus, Search } from "lucide-react";
import { WelcomeDialog } from "@/components/web/WelcomeDialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { orderBlogTopics, type BlogTopic } from "@/lib/blog-topics";
import { isCanonicalPostTag, type PostTag } from "@/lib/constants/post-tags";
import { buildDiscoverTopicLink } from "@/lib/discover";
import { cn } from "@/lib/utils";
import { FeaturedArticles, FeaturedArticlesSkeleton } from "./FeaturedArticles";

const SECTION_TITLE_CLASS =
  "type-section-title border-b border-border bg-muted/35 px-page-gutter py-stack sm:px-page-gutter-md";

export function DashboardOverview({
  featuredPostIds,
}: {
  featuredPostIds: string[];
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const personalArgs = !isLoading && isAuthenticated ? {} : "skip";
  const { results: drafts, status: draftsStatus } = usePaginatedQuery(
    api.posts.getDrafts,
    personalArgs,
    { initialNumItems: 1 },
  );
  const { results: bookmarks, status: bookmarksStatus } = usePaginatedQuery(
    api.bookmarks.getBookmarkedPosts,
    personalArgs,
    { initialNumItems: 5 },
  );
  const { results: notifications, status: notificationsStatus } =
    usePaginatedQuery(api.notifications.getNotifications, personalArgs, {
      initialNumItems: 20,
    });
  const markRead = useMutation(api.notifications.markRead);
  const featured = useQuery(
    api.discover.getFeaturedPosts,
    featuredPostIds.length > 0 ? { postIds: featuredPostIds } : "skip",
  );
  const topics = useQuery(api.discover.getTopics, {});
  const topicLinks = orderBlogTopics(
    (topics ?? []).filter((topic): topic is BlogTopic & { tag: PostTag } =>
      isCanonicalPostTag(topic.tag),
    ),
  ).slice(0, 4);
  const isLoadingFeatured =
    featuredPostIds.length > 0 && featured === undefined;
  const articles = featured ?? [];
  const isLoadingDashboard =
    isLoading ||
    isLoadingFeatured ||
    topics === undefined ||
    (isAuthenticated &&
      [draftsStatus, bookmarksStatus, notificationsStatus].includes(
        "LoadingFirstPage",
      ));

  const draft = personalArgs !== "skip" ? drafts[0] : undefined;
  const saved = personalArgs !== "skip" ? bookmarks[0] : undefined;
  const replyCandidate =
    personalArgs !== "skip"
      ? notifications.find(
          (item) =>
            item.type === "comment" &&
            item.isReply &&
            item.readAt === undefined,
        )
      : undefined;
  const reply = replyCandidate?.type === "comment" ? replyCandidate : undefined;

  return (
    <div className="mx-auto w-full max-w-7xl px-page-gutter py-page-block sm:px-page-gutter-md lg:px-page-gutter-lg">
      {!isLoadingDashboard && <WelcomeDialog />}
      <div className="@container/dashboard border border-border">
        {isLoadingDashboard ? (
          <div
            role="status"
            aria-label="Loading dashboard"
            className="motion-reduce:[&_[data-slot=skeleton]]:animate-none"
          >
            <div className="flex items-center justify-between gap-stack border-b border-border px-page-gutter py-page-block sm:px-page-gutter-md">
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-10 w-28" />
            </div>
            {featuredPostIds.length > 0 && (
              <FeaturedArticlesSkeleton pickCount={featuredPostIds.length} />
            )}
            <div className="grid @min-[46rem]/dashboard:grid-cols-2">
              {[0, 1].map((section) => (
                <div
                  key={section}
                  className="border-b border-border @min-[46rem]/dashboard:odd:border-e"
                >
                  <div className="border-b border-border px-page-gutter py-stack">
                    <Skeleton className="h-5 w-32" />
                  </div>
                  <div className="px-page-gutter py-stack">
                    <Skeleton className="h-11 w-full" />
                  </div>
                </div>
              ))}
            </div>
            <div className="px-page-gutter py-stack">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="mt-stack h-12 w-full" />
            </div>
          </div>
        ) : (
          <>
            <header className="flex flex-wrap items-center justify-between gap-stack border-b border-border px-page-gutter py-page-block sm:px-page-gutter-md">
              <h1 className="type-page-title">Dashboard</h1>
              <Button asChild className="density-target">
                <Link href="/create">
                  <Plus data-icon="inline-start" /> New Post
                </Link>
              </Button>
            </header>

            {articles.length > 0 ? (
              <FeaturedArticles articles={articles} />
            ) : null}

            <div
              className={cn(
                "grid",
                topicLinks.length > 0 && "@min-[46rem]/dashboard:grid-cols-2",
              )}
            >
              <section
                aria-labelledby="dashboard-search"
                className="grid min-w-0 grid-rows-[auto_1fr]"
              >
                <h2 id="dashboard-search" className={SECTION_TITLE_CLASS}>
                  Find a story
                </h2>
                <form
                  action="/blog#blog-results"
                  role="search"
                  className="grid items-center px-page-gutter py-stack sm:px-page-gutter-md"
                >
                  <FieldGroup>
                    <Field
                      orientation="horizontal"
                      className="grid grow grid-cols-[minmax(0,1fr)_auto] items-center gap-stack-tight"
                    >
                      <div className="relative min-w-0">
                        <FieldLabel
                          htmlFor="dashboard-query"
                          className="sr-only"
                        >
                          Search published posts
                        </FieldLabel>
                        <Search
                          aria-hidden="true"
                          className="pointer-events-none absolute start-stack top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                          id="dashboard-query"
                          name="q"
                          type="search"
                          placeholder="Search published posts"
                          className="h-11 ps-10 pe-stack"
                          required
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="ghost"
                        className="density-target px-stack text-primary hover:text-primary"
                      >
                        Search
                      </Button>
                    </Field>
                  </FieldGroup>
                </form>
                {!isLoadingFeatured && articles.length === 0 && (
                  <div className="border-t border-border px-page-gutter sm:px-page-gutter-md">
                    <Button
                      asChild
                      variant="link"
                      className="density-target px-0"
                    >
                      <Link href="/blog">Browse Blog</Link>
                    </Button>
                  </div>
                )}
              </section>

              {topicLinks.length > 0 && (
                <section
                  aria-labelledby="dashboard-topics"
                  className="grid min-w-0 grid-rows-[auto_1fr] border-t border-border @min-[46rem]/dashboard:border-s @min-[46rem]/dashboard:border-t-0"
                >
                  <h2 id="dashboard-topics" className={SECTION_TITLE_CLASS}>
                    Hot topics
                  </h2>
                  <ul className="grid auto-rows-fr grid-cols-2 [&>li:nth-child(even)]:border-s [&>li:nth-child(n+3)]:border-t [&>li]:border-border">
                    {topicLinks.map(({ tag, publishedCount }) => (
                      <li key={tag} className="min-w-0">
                        <Link
                          href={`${buildDiscoverTopicLink(tag)}#blog-results`}
                          className="dashboard-grid-control density-target flex h-full min-h-12 flex-wrap content-center items-center justify-between gap-x-stack-tight px-page-gutter py-stack-tight text-sm font-medium transition-colors sm:px-page-gutter-md hover:bg-muted/40 dark:hover:bg-muted/40"
                        >
                          <span className="min-w-0 wrap-break-word">{tag}</span>{" "}
                          <span className="type-supporting shrink-0 font-normal text-muted-foreground">
                            {publishedCount}{" "}
                            {publishedCount === 1 ? "post" : "posts"}
                          </span>
                        </Link>
                      </li>
                    ))}
                    {topicLinks.length % 2 === 1 && <li aria-hidden="true" />}
                  </ul>
                </section>
              )}
            </div>

            {(draft || reply || saved) && (
              <section
                aria-labelledby="dashboard-personal"
                className="border-t border-border"
              >
                <h2 id="dashboard-personal" className={SECTION_TITLE_CLASS}>
                  Pick up where you left off
                </h2>
                <ul className="grid divide-y divide-border sm:grid-flow-col sm:auto-cols-fr sm:divide-x sm:divide-y-0">
                  {draft && (
                    <li>
                      <ActivityLink
                        href={
                          draft.sourcePostId
                            ? `/create?editPostId=${encodeURIComponent(draft.sourcePostId)}`
                            : `/create?draftId=${encodeURIComponent(draft._id)}`
                        }
                        title="Resume draft"
                        detail={draft.title.trim() || "Untitled draft"}
                        icon={PenLine}
                      />
                    </li>
                  )}
                  {reply && (
                    <li>
                      <ActivityLink
                        href={`/blog/${reply.postId}/comments/${reply.commentId}`}
                        title="Open unread reply"
                        detail={`${reply.actorName?.trim() || "Someone"} replied on ${reply.postTitle}`}
                        icon={MessageCircle}
                        onNavigate={() => {
                          void markRead({ notificationId: reply._id }).catch(
                            () => {
                              /* A failed mark leaves the reply unread. */
                            },
                          );
                        }}
                      />
                    </li>
                  )}
                  {saved && (
                    <li>
                      <ActivityLink
                        href={`/blog/${saved._id}`}
                        title="Open latest saved post"
                        detail={saved.title}
                        icon={Bookmark}
                      />
                    </li>
                  )}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ActivityLink({
  href,
  title,
  detail,
  icon: Icon,
  onNavigate,
}: {
  href: string;
  title: string;
  detail: string;
  icon: typeof Bookmark;
  onNavigate?: () => void;
}) {
  return (
    <Button
      asChild
      variant="outline"
      size="lg"
      className="dashboard-grid-control density-target h-full min-h-12 w-full justify-start gap-stack-tight rounded-none border-0 bg-transparent px-page-gutter py-stack text-start shadow-none transition-colors hover:bg-muted/40 sm:px-page-gutter-md dark:bg-transparent dark:hover:bg-muted/40"
    >
      <Link href={href} onClick={onNavigate}>
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
        <span className="min-w-0 grow">
          <span className="block font-medium">{title}</span>
          <span className="type-supporting block wrap-break-word text-muted-foreground">
            {detail}
          </span>
        </span>
      </Link>
    </Button>
  );
}
