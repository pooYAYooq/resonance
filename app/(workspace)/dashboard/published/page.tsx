import { PublishedSection } from "../_components/PublishedSection";

export default function DashboardPublishedRoute() {
  return (
    <section
      aria-labelledby="my-posts-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-subsection px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg"
    >
      <header className="flex flex-col gap-stack-tight">
        <h1 id="my-posts-title" className="type-page-title">
          My Posts
        </h1>
        <p className="type-supporting text-muted-foreground">
          All of your published posts.
        </p>
      </header>
      <PublishedSection />
    </section>
  );
}
