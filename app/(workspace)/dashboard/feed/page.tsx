import type { Metadata } from "next";
import { FeedContent } from "./_components/FeedContent";

export const metadata: Metadata = {
  title: "Feed",
  robots: { index: false, follow: false },
};

export default function DashboardFeedRoute() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-subsection px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg">
      <header className="flex flex-col gap-stack-tight">
        <h1 className="type-page-title">Feed</h1>
        <p className="type-supporting text-muted-foreground">
          The latest posts from authors you follow.
        </p>
      </header>
      <FeedContent />
    </section>
  );
}
