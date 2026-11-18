import Link from "next/link";
import { AuthCTA } from "@/components/web/AuthCTA";

export function ClosingCtaSection() {
  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto w-full">
        <div className="border border-border/50 bg-gradient-to-br from-muted/20 via-muted/10 to-muted/5 p-8 text-center sm:p-12 lg:p-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            The next post could be yours.
          </h2>
          <p className="type-lead text-muted-foreground mt-stack">
            Start with a blank page. The editor and review step are ready when
            you are.
          </p>
          <AuthCTA
            label="Start writing"
            href="/auth/sign-up"
            className="mt-subsection flex justify-center"
          />
          <Link
            className="mt-stack inline-block type-control text-muted-foreground underline underline-offset-4 hover:text-foreground"
            href="/blog"
          >
            Read the Blog first
          </Link>
        </div>
      </div>
    </section>
  );
}
