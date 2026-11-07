import { DraftsSection } from "../_components/DraftsSection";

export default function DashboardDraftsRoute() {
  return (
    <section
      aria-labelledby="drafts-title"
      className="mx-auto flex w-full max-w-6xl flex-col gap-subsection px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg"
    >
      <header className="flex flex-col gap-stack-tight">
        <h1 id="drafts-title" className="type-page-title">
          Drafts
        </h1>
        <p className="type-supporting text-muted-foreground">
          Your unfinished posts, ready to resume.
        </p>
      </header>
      <DraftsSection />
    </section>
  );
}
