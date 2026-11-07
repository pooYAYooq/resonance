import type { Metadata } from "next";
import { LikedSection } from "./_components/LikedSection";

export const metadata: Metadata = {
  title: "Liked posts",
  description: "Posts that resonated with you, most recently liked first.",
};

export default function DashboardLikedRoute() {
  return (
    <section
      aria-labelledby="liked-posts-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-stack px-page-gutter py-page-block sm:gap-subsection sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg"
    >
      <header className="flex flex-col gap-stack-tight">
        <h1 id="liked-posts-title" className="type-page-title">
          <span className="sm:hidden">Liked</span>
          <span className="hidden sm:inline">Liked posts</span>
        </h1>
        <p className="hidden type-supporting text-muted-foreground sm:block">
          Posts that resonated with you, most recently liked first.
        </p>
      </header>
      <LikedSection />
    </section>
  );
}
