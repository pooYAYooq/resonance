/**
 * Renders a single comment row with author metadata, a timestamp, and the
 * actions available to the viewer. Used inside the article conversation and
 * the focused comment page.
 */

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { CommentTimestamp } from "./CommentTimestamp";
import { UserAvatar } from "./UserAvatar";
import { CommentLikeButton } from "./CommentLikeButton";
import type { Id } from "@/convex/_generated/dataModel";
import { buildProfilePath } from "@/lib/username";
import { copyText } from "@/lib/clipboard";

interface CommentCardProps {
  commentId: Id<"comments">;
  postId?: Id<"posts">;
  authorName: string;
  authorUsername: string | null;
  body: string;
  createdAt: number;
  authorId: string;
  authorAvatarUrl?: string | null;
  isLiked: boolean;
  likeCount: number;
  isPostAuthor?: boolean;
  deletedAt?: number;
  editedAt?: number;
  onReply?: () => void;
  viewerId?: string;
  replyTargetName?: string | null;
  /** Article comments link their timestamp to the focused comment page. */
  showPermalink?: boolean;
  /** Replies use the smaller avatar and type scale. */
  compact?: boolean;
  selectedLabel?: string;
}

export function CommentCard(props: CommentCardProps) {
  return <CommentCardContent key={props.viewerId ?? "anonymous"} {...props} />;
}

function CommentCardContent({
  commentId,
  postId,
  authorName,
  authorUsername,
  body,
  createdAt,
  authorId,
  authorAvatarUrl,
  isLiked,
  likeCount,
  isPostAuthor = false,
  deletedAt,
  editedAt,
  onReply,
  viewerId,
  replyTargetName,
  showPermalink = false,
  compact = false,
  selectedLabel,
}: CommentCardProps) {
  const [editing, setEditing] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState(body);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleted = useRef(false);
  const edit = useMutation(api.comments.editComment);
  const remove = useMutation(api.comments.deleteComment);
  const owner = viewerId !== undefined && viewerId === authorId;
  const showYouBadge = owner && !isPostAuthor;

  function restoreActionFocus() {
    if (moreButton.current) {
      moreButton.current.focus();
      return;
    }
    document.getElementById(`comment-${commentId}`)?.focus();
  }

  if (deletedAt !== undefined)
    return (
      <div
        id={`comment-${commentId}`}
        tabIndex={-1}
        data-comment-focus-target
        className="type-supporting text-muted-foreground py-2"
      >
        This comment was deleted
      </div>
    );

  async function copyLink() {
    if (!postId) return;
    const url = `${window.location.origin}/blog/${postId}/comments/${commentId}`;
    try {
      await copyText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  }

  return (
    <div
      id={`comment-${commentId}`}
      tabIndex={-1}
      data-comment-focus-target
      data-surface-layout="comment"
      className={`scroll-mt-24 ${
        compact
          ? "grid grid-cols-[28px_minmax(0,1fr)] gap-2.5"
          : "grid grid-cols-[36px_minmax(0,1fr)] gap-3"
      } py-2`}
    >
      <UserAvatar
        userId={authorId}
        name={authorName}
        avatarUrl={authorAvatarUrl}
        className={`${compact ? "size-7" : "size-9"} shrink-0`}
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {authorUsername ? (
            <Link
              href={buildProfilePath(authorUsername)}
              className="type-supporting font-semibold hover:text-primary hover:underline"
            >
              {authorName}
            </Link>
          ) : (
            <span className="type-supporting font-semibold">{authorName}</span>
          )}
          {isPostAuthor && (
            <span className="text-xs text-[var(--comment-teal)]">Author</span>
          )}
          {showYouBadge && (
            <span className="text-xs text-[var(--comment-teal)]">You</span>
          )}
          <CommentTimestamp
            createdAt={createdAt}
            href={
              showPermalink && postId
                ? `/blog/${postId}/comments/${commentId}`
                : undefined
            }
          />
          {selectedLabel && (
            <span className="text-xs text-primary">{selectedLabel}</span>
          )}
          {editedAt !== undefined && (
            <span className="type-supporting text-muted-foreground">
              Edited
            </span>
          )}
        </div>

        {replyTargetName && (
          <p className="type-supporting text-[var(--comment-teal)] mt-1">
            Replying to {replyTargetName}
          </p>
        )}

        {editing ? (
          <form
            className="mt-2"
            onSubmit={async (event) => {
              event.preventDefault();
              setPending(true);
              try {
                await edit({ commentId, body: draft });
                setEditing(false);
                restoreActionFocus();
              } catch {
                toast.error("Could not edit comment. Please try again.");
              } finally {
                setPending(false);
              }
            }}
          >
            <Textarea
              aria-label="Edit comment"
              autoFocus
              disabled={pending}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <div className="flex gap-2 mt-2">
              <Button disabled={pending} type="submit">
                Save
              </Button>
              <Button
                variant="ghost"
                type="button"
                disabled={pending}
                onClick={() => {
                  setDraft(body);
                  setEditing(false);
                  restoreActionFocus();
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-base sm:text-[17px] leading-relaxed text-foreground whitespace-pre-wrap mt-2">
            {body}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-start gap-x-4 gap-y-1 mt-1 text-muted-foreground">
          {onReply && !owner && (
            <button
              type="button"
              onClick={onReply}
              className="density-target type-supporting text-muted-foreground hover:text-primary hover:underline"
            >
              Reply
            </button>
          )}
          <span data-comment-likes>
            <CommentLikeButton
              commentId={commentId}
              isLiked={isLiked}
              likeCount={likeCount}
            />
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                ref={moreButton}
                type="button"
                className="density-target type-supporting text-muted-foreground hover:text-primary hover:underline"
                aria-label={`More actions for ${authorName}'s comment`}
              >
                <span aria-hidden="true">•••</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="density-menu min-w-36">
              {postId && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href={`/blog/${postId}/comments/${commentId}`}>
                      Start from here
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void copyLink()}>
                    Copy link
                  </DropdownMenuItem>
                </>
              )}
              {owner && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      setDraft(body);
                      setEditing(true);
                    }}
                  >
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setDeleteOpen(true)}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!pending) setDeleteOpen(open);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            if (deleted.current) {
              event.preventDefault();
              const fallback =
                document.querySelector<HTMLElement>(
                  "[data-destination-heading]",
                ) ?? document.getElementById("comments");
              if (fallback) {
                fallback.tabIndex = -1;
                fallback.focus({ preventScroll: true });
              }
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Delete comment?</AlertDialogTitle>
            <AlertDialogDescription>
              Your message will be removed. Replies remain in the conversation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={async (event) => {
                event.preventDefault();
                setPending(true);
                try {
                  await remove({ commentId });
                  deleted.current = true;
                  setDeleteOpen(false);
                  const fallback =
                    document.querySelector<HTMLElement>(
                      "[data-destination-heading]",
                    ) ?? document.getElementById("comments");
                  if (fallback) {
                    fallback.tabIndex = -1;
                    fallback.focus({ preventScroll: true });
                  }
                } catch {
                  toast.error("Could not delete comment. Please try again.");
                } finally {
                  setPending(false);
                }
              }}
            >
              Delete comment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
