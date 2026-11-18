import type { ReactNode } from "react";
import { HarmonicWaves } from "@/components/web/HarmonicWaves";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronUp,
  Heart,
  PenLine,
  Redo2,
  Undo2,
} from "lucide-react";

const TITLE = "The Quiet Work of Revision";
const QUOTE =
  "The second is a conversation with the reader. Most of the work happens in between, in the quiet where no one is watching.";
const TOPICS = ["Design", "Culture"] as const;
const SELECTED_TOPICS = new Set<string>(TOPICS);
const DETAILS_TAGS = [
  "Technology",
  "Design",
  "Culture",
  "Science",
  "Music",
  "Nature",
];

function MockButton({
  children,
  variant = "outline",
  size = "sm",
  className,
}: {
  children: ReactNode;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        buttonVariants({ variant, size }),
        "pointer-events-none cursor-default",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Cover() {
  return (
    <div className="relative aspect-video overflow-hidden border-b border-border">
      <HarmonicWaves />
    </div>
  );
}

function Byline({ published = false }: { published?: boolean }) {
  return (
    <div className="mt-4 flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold uppercase">
        ME
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
          <p className="min-w-0 wrap-anywhere text-base font-semibold capitalize text-foreground">
            Mara Ellison
          </p>
          {published && (
            <span className="inline-flex h-7 items-center rounded-md border border-border px-2 text-xs font-semibold text-foreground">
              Follow
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          {published ? (
            <p>
              <span className="font-semibold text-foreground">
                Published on:
              </span>{" "}
              12 November 2026
            </p>
          ) : (
            <p>Not published yet</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Topics() {
  return (
    <nav aria-label="Post topics" className="mt-3 flex flex-wrap gap-2">
      {TOPICS.map((topic) => (
        <span
          key={topic}
          className="inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground"
        >
          {topic}
        </span>
      ))}
    </nav>
  );
}

function ArticleBody() {
  return (
    <div className="flex flex-col gap-5 text-lg leading-[1.5]">
      <p>The first draft is a conversation with yourself.</p>
      <blockquote className="border-l-2 border-border pl-4 italic text-muted-foreground">
        {QUOTE}
      </blockquote>
      <p>
        Revision is not repair. It is the process of discovering what the piece
        was trying to say, and then saying it plainly.
      </p>
    </div>
  );
}

function EditorCover() {
  return (
    <div className="surface-media relative aspect-video w-full max-w-md overflow-hidden sm:w-80">
      <HarmonicWaves />
    </div>
  );
}

function PostDetails() {
  return (
    <div className="mt-16 border-t border-border pt-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="type-section-title">Post details</h3>
          <p className="mt-1 type-supporting text-muted-foreground">
            Inline media and the tags readers can use to find this post.
          </p>
        </div>
        <ChevronUp
          className="size-5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="type-control">Tags</p>
        <p className="type-supporting text-muted-foreground">
          {SELECTED_TOPICS.size} / 5
        </p>
      </div>
      <p className="mt-1 type-supporting text-muted-foreground">
        Choose up to 5.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
        {DETAILS_TAGS.map((tag) => {
          const selected = SELECTED_TOPICS.has(tag);
          return (
            <span
              key={tag}
              data-tag={tag}
              data-selected={selected ? "true" : "false"}
              className="flex items-center gap-2 type-supporting text-foreground"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-sm border",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input",
                )}
              >
                {selected && <Check className="size-3" />}
              </span>
              {tag}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function DraftPreview() {
  return (
    <>
      <div className="surface-chrome flex flex-col gap-3 border-b border-border bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <PenLine className="size-5" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col">
            <p className="truncate type-body font-semibold tracking-tight">
              Draft
            </p>
            <p className="type-supporting text-muted-foreground">
              Make it yours. Review it before publishing.
            </p>
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-nowrap sm:items-center">
          <MockButton
            variant="ghost"
            className="h-11 w-full justify-center sm:h-9 sm:w-auto"
          >
            Start fresh
          </MockButton>
          <MockButton className="h-11 w-full justify-center sm:h-9 sm:w-auto">
            Save draft
          </MockButton>
          <MockButton
            variant="default"
            className="col-span-2 h-11 w-full justify-center sm:col-span-1 sm:h-9 sm:w-auto"
          >
            Review for publication
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </MockButton>
        </div>
      </div>
      <div className="bg-muted/50">
        <div className="mx-auto flex w-full max-w-[808px] flex-col px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
          <section aria-label="Cover" className="flex flex-col gap-3">
            <p className="type-supporting text-muted-foreground">
              A cover is required to publish.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <EditorCover />
              <div className="flex flex-wrap items-center gap-2">
                <MockButton variant="outline" size="default">
                  Replace cover
                </MockButton>
                <MockButton variant="outline" size="default">
                  Remove cover
                </MockButton>
              </div>
            </div>
          </section>
          <p className="mt-10 border-b border-border py-2 text-4xl leading-tight font-semibold tracking-tight">
            {TITLE}
          </p>
          <div className="mt-5 pl-6 sm:pl-14">
            <div className="flex flex-col gap-3 text-base leading-relaxed">
              <p>The first draft is a conversation with yourself.</p>
              <blockquote className="border-l-2 border-border pl-4 text-muted-foreground">
                {QUOTE}
              </blockquote>
              <p>
                Revision is not repair. It is the process of discovering what
                the piece was trying to say, and then saying it plainly.
              </p>
            </div>
          </div>
          <div className="mt-4 mb-2 flex items-center justify-center gap-4 text-muted-foreground">
            <span className="flex size-10 items-center justify-center">
              <Undo2 className="size-5" aria-hidden="true" />
            </span>
            <span className="flex size-10 items-center justify-center">
              <Redo2 className="size-5" aria-hidden="true" />
            </span>
          </div>
          <PostDetails />
        </div>
      </div>
    </>
  );
}

export function ReviewPreview() {
  return (
    <>
      <div className="surface-chrome grid min-h-[60px] grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border bg-background px-4 py-3">
        <MockButton variant="ghost" className="justify-self-start">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Back to editing</span>
          <span className="sm:hidden">Edit</span>
        </MockButton>
        <p className="type-control tracking-tight text-foreground">Preview</p>
        <MockButton variant="default" className="justify-self-end">
          Publish
        </MockButton>
      </div>
      <Cover />
      <article className="px-page-gutter pb-8">
        <div className="mx-auto w-full max-w-[700px]">
          <h3 className="mt-6 font-serif text-[clamp(2.25rem,4vw,3.359rem)] font-bold leading-[1.1] tracking-tight text-foreground">
            {TITLE}
          </h3>
          <Byline />
          <Topics />
          <Separator className="my-8" orientation="horizontal" decorative />
          <ArticleBody />
        </div>
      </article>
    </>
  );
}

export function PublishedPreview() {
  return (
    <>
      <div className="flex items-center border-b border-border bg-background px-4 py-3">
        <span className="inline-flex items-center gap-1.5 type-control text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to Blog
        </span>
      </div>
      <Cover />
      <article className="px-page-gutter pb-8">
        <div className="mx-auto w-full max-w-[700px]">
          <h3 className="mt-6 font-serif text-[clamp(2.25rem,4vw,3.359rem)] font-bold leading-[1.1] tracking-tight text-foreground">
            {TITLE}
          </h3>
          <Byline published />
          <Topics />
          <Separator className="my-8" orientation="horizontal" decorative />
          <ArticleBody />
          <Separator className="my-8" orientation="horizontal" decorative />
          <div className="flex flex-wrap items-center gap-3">
            <MockButton variant="outline" size="lg">
              <Heart className="size-4" aria-hidden="true" />
              Like
            </MockButton>
            <MockButton variant="outline" size="lg">
              <Bookmark className="size-4" aria-hidden="true" />
              Save
            </MockButton>
            <span className="type-supporting text-muted-foreground">
              12 comments
            </span>
          </div>
          <div className="mt-6">
            <p className="type-supporting font-semibold text-foreground">
              Discussion
            </p>
            <div className="mt-3 flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold uppercase">
                JR
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  Jonah Reed{" "}
                  <span className="type-supporting font-normal text-muted-foreground">
                    2h ago
                  </span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  The part about revision as discovery is exactly right. I
                  needed this today.
                </p>
              </div>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
