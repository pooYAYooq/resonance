import Link from "next/link";
import type { Metadata } from "next";
import { api } from "@/convex/_generated/api";
import { fetchAuthQuery } from "@/lib/auth-server";
import { CommentSection } from "@/components/web/CommentSection";
import { ConversationPostHeader } from "@/components/web/ConversationPostHeader";

export const metadata: Metadata = {
  title: "Conversation",
  robots: { index: false },
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  const data = await fetchAuthQuery(api.comments.getCommentDestination, {
    postId,
    commentId: "",
  });
  if (!data)
    return (
      <section className="mx-auto w-full max-w-175 py-6">
        <h1 className="type-page-title">Post unavailable</h1>
        <Link href="/blog" className="mt-4 inline-block type-control underline">
          Discover posts
        </Link>
      </section>
    );
  return (
    <section className="mx-auto w-full max-w-175 space-y-6 py-6">
      <ConversationPostHeader post={data.post} />
      <CommentSection initialTotalCount={data.post.commentCount} fullPage />
    </section>
  );
}
