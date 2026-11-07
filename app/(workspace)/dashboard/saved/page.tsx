import type { Metadata } from "next";
import { SavedSection } from "./_components/SavedSection";

export const metadata: Metadata = {
  title: "Saved posts",
  description: "Posts you saved to revisit, newest first.",
};

export default function DashboardSavedRoute() {
  return (
    <section
      aria-labelledby="saved-posts-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-stack px-page-gutter py-page-block sm:gap-subsection sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg"
    >
      <header className="flex flex-col gap-stack-tight">
        <h1 id="saved-posts-title" className="type-page-title">
          <span className="sm:hidden">Saved</span>
          <span className="hidden sm:inline">Saved posts</span>
        </h1>
        <p className="hidden type-supporting text-muted-foreground sm:block">
          Posts you saved to revisit, newest first.
        </p>
      </header>
      <SavedSection />
    </section>
  );
}
