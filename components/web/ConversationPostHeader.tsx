import Link from "next/link";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { formatPostDate } from "@/lib/relative-time";
import { CoverImage } from "./CoverImage";

type Post = NonNullable<
  FunctionReturnType<typeof api.comments.getCommentDestination>
>["post"];

export function ConversationPostHeader({ post }: { post: Post }) {
  return (
    <header className="border border-border">
      <Link
        href={`/blog/${post.id}`}
        className="block border-b border-border px-4 py-2 type-supporting text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
      >
        Back to post
      </Link>
      <div className="flex flex-col sm:flex-row sm:items-stretch">
        <Link
          href={`/blog/${post.id}`}
          tabIndex={-1}
          aria-hidden="true"
          className="relative h-32 w-full shrink-0 overflow-hidden border-b border-border sm:h-auto sm:aspect-[3/2] sm:w-72 sm:border-r sm:border-b-0"
        >
          <CoverImage
            src={post.imageUrl}
            alt=""
            sizes="(min-width: 640px) 288px, 100vw"
            className="object-cover"
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col px-4 py-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-primary">
            Discussion on:
          </p>
          <h1 className="font-serif text-2xl font-semibold leading-tight sm:line-clamp-2 sm:text-3xl">
            <Link href={`/blog/${post.id}`} className="hover:underline">
              {post.title}
            </Link>
          </h1>
          <p className="mt-2 type-supporting text-muted-foreground">
            By {post.authorName}
            {post.publishedAt != null && (
              <>
                {" "}
                ·{" "}
                <time dateTime={new Date(post.publishedAt).toISOString()}>
                  {formatPostDate(post.publishedAt)}
                </time>
              </>
            )}
          </p>
          <div className="mt-auto pt-4">
            <div className="border-t border-border pt-3">
              <p className="type-supporting font-medium text-foreground">
                {post.commentCount === 1
                  ? "1 comment in the conversation"
                  : `${post.commentCount} comments in the conversation`}
              </p>
              {post.tags?.length > 0 && (
                <p className="mt-1 type-supporting text-muted-foreground">
                  {post.tags.join(" · ")}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
