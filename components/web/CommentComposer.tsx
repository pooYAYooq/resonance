"use client";
import { Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import z from "zod";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { commentBodySchema } from "@/schemas/comment";
import { buildAuthHref, getCurrentReturnTo } from "@/lib/auth-return";
import { useHydrated } from "@/lib/use-hydrated";
import { Field, FieldError, FieldLabel } from "../ui/field";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { UserAvatar } from "./UserAvatar";
import {
  clearCommentDraft,
  readCommentDraft,
  writeCommentDraft,
  selectCommentDraftOwner,
  commentDraftSnapshot,
} from "@/lib/comment-draft";

type ComposerProps = {
  postId: Id<"posts"> | undefined;
  replyToId?: Id<"comments">;
  replyToName?: string;
  replyTargetKind?: "root" | "reply";
  focusOnMount?: boolean;
  replyUnavailable?: boolean;
  onCancelReply?: () => void;
  onSubmitted?: (id: Id<"comments">) => void;
};

/** Isolate form state by authenticated identity and wait for identity resolution. */
export function CommentComposer(props: ComposerProps) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const hydrated = useHydrated();
  const viewer = useQuery(
    api.comments.getViewerId,
    isAuthenticated && !isLoading ? {} : "skip",
  );
  const profile = useQuery(
    api.users.getCurrentUser,
    isAuthenticated && !isLoading ? {} : "skip",
  );
  if (!hydrated || isLoading || (isAuthenticated && !viewer))
    return <div aria-busy="true" className="min-h-44" />;
  const owner = isAuthenticated ? viewer! : "anonymous";
  return (
    <CommentComposerForm
      key={`${owner}:${props.postId}:${props.replyToId ?? "root"}`}
      {...props}
      isAuthenticated={isAuthenticated}
      draftOwner={owner}
      viewerId={viewer ?? undefined}
      avatarUrl={
        profile && profile.userId === viewer ? profile.avatarUrl : null
      }
    />
  );
}

function CommentComposerForm({
  postId,
  replyToId,
  replyToName,
  replyTargetKind = "reply",
  focusOnMount,
  replyUnavailable,
  onCancelReply,
  onSubmitted,
  isAuthenticated,
  draftOwner,
  viewerId,
  avatarUrl,
}: ComposerProps & {
  isAuthenticated: boolean;
  draftOwner: string;
  viewerId?: string;
  avatarUrl?: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [focused, setFocused] = useState(false);
  const fieldId = useId();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [alternateDrafts, setAlternateDrafts] = useState<string[]>([]);
  const router = useRouter();
  const draftPost =
    postId && draftOwner ? `${draftOwner}:${postId}` : undefined;
  const alternateKey = `alternate:${replyToId ?? "root"}`;
  // React Hook Form with Zod validation. Only the body field is user-provided;
  // The owning view supplies postId; it is injected in the submit handler.
  const form = useForm({
    resolver: zodResolver(commentBodySchema),
    defaultValues: {
      body: "",
    },
  });
  useEffect(() => {
    if (!draftPost) return;
    try {
      if (isAuthenticated && draftOwner)
        selectCommentDraftOwner(sessionStorage, draftOwner);
      let body = readCommentDraft(sessionStorage, draftPost, replyToId);
      const storedAlternates = readCommentDraft(
        sessionStorage,
        draftPost,
        alternateKey,
      );
      let alternates: string[] = [];
      if (storedAlternates) {
        try {
          const parsed: unknown = JSON.parse(storedAlternates);
          alternates =
            Array.isArray(parsed) && parsed.every((v) => typeof v === "string")
              ? parsed
              : [storedAlternates];
        } catch {
          alternates = [storedAlternates];
        }
      }
      if (isAuthenticated && postId) {
        const anonymousPost = `anonymous:${postId}`;
        const anonymousDraft = readCommentDraft(
          sessionStorage,
          anonymousPost,
          replyToId,
        );
        if (anonymousDraft) {
          if (body && body !== anonymousDraft) {
            if (!alternates.includes(anonymousDraft))
              alternates.push(anonymousDraft);
            writeCommentDraft(
              sessionStorage,
              draftPost,
              alternateKey,
              JSON.stringify(alternates),
            );
            clearCommentDraft(sessionStorage, anonymousPost, replyToId);
          } else {
            body = anonymousDraft;
            writeCommentDraft(sessionStorage, draftPost, replyToId, body);
            clearCommentDraft(sessionStorage, anonymousPost, replyToId);
          }
        }
      }
      if (body) writeCommentDraft(sessionStorage, draftPost, replyToId, body);
      form.setValue("body", body);
      // Session storage is read only after client hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAlternateDrafts(alternates);
    } catch {
      /* storage is optional */
    }
  }, [
    draftPost,
    replyToId,
    form,
    isAuthenticated,
    postId,
    draftOwner,
    alternateKey,
  ]);

  // Submits the comment via a Convex mutation inside a transition.
  // Validate the owning post before invoking the mutation.
  // Errors surface as Sonner toasts so the user can retry.
  async function onSubmit(values: z.infer<typeof commentBodySchema>) {
    if (!isAuthenticated || replyUnavailable) return;
    if (!postId) {
      toast.error("Couldn't post your comment. Try again.");
      return;
    }

    const submittedBody = form.getValues("body");
    let snapshot: string | null | undefined;
    try {
      snapshot = draftPost
        ? commentDraftSnapshot(sessionStorage, draftPost, replyToId)
        : undefined;
    } catch {
      snapshot = undefined;
    }
    startTransition(async () => {
      try {
        const id = await createComment({
          ...values,
          postId,
          ...(replyToId ? { replyToId } : {}),
        });
        toast.success("Comment posted");
        let unchanged = form.getValues("body") === submittedBody;
        if (draftPost && snapshot !== undefined) {
          try {
            unchanged =
              unchanged &&
              commentDraftSnapshot(sessionStorage, draftPost, replyToId) ===
                snapshot;
            if (unchanged)
              clearCommentDraft(sessionStorage, draftPost, replyToId);
          } catch {
            /* storage is optional */
          }
        }
        if (unchanged && mounted.current) {
          form.reset();
          onSubmitted?.(id);
        }
      } catch (error) {
        const data =
          error && typeof error === "object" && "data" in error
            ? error.data
            : undefined;
        const message =
          typeof data === "string"
            ? data
            : error instanceof Error
              ? error.message
              : "";
        toast.error(
          message.startsWith("You are commenting too quickly.") ||
            message.startsWith("Comment must be between")
            ? message
            : message === "Reply target is unavailable."
              ? "This comment was deleted. Your draft is still saved."
              : "Couldn't post your comment. Try again.",
        );
      }
    });
  }

  const createComment = useMutation(api.comments.createComment);
  const returnTo = () =>
    replyToId && postId
      ? `/blog/${postId}/comments/${replyToId}`
      : getCurrentReturnTo();

  const targetLabel = replyToId
    ? replyUnavailable
      ? "Replying to a deleted comment"
      : replyTargetKind === "reply"
        ? `Replying to ${replyToName ?? "a comment"}`
        : null
    : null;
  const submitLabel = replyToId ? "Post reply" : "Post comment";
  const fieldLabel = replyToId ? "Reply" : "Join the conversation";
  const placeholder = replyToId
    ? "Write a reply..."
    : "Join the conversation...";

  return (
    <>
      <form
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
        className="spacing-form density-form-controls flex flex-col gap-form"
      >
        <div className="flex items-start gap-3">
          {isAuthenticated && viewerId && (
            <UserAvatar
              userId={viewerId}
              name="You"
              avatarUrl={avatarUrl}
              className="size-9 shrink-0 mt-1"
            />
          )}
          <div className="min-w-0 flex-1">
            {targetLabel && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 type-supporting text-[var(--comment-teal)]">
                <span>{targetLabel}</span>
              </div>
            )}
            {replyUnavailable && (
              <p
                role="status"
                className="mb-2 type-supporting text-muted-foreground"
              >
                This comment was deleted. Your draft is still saved.
              </p>
            )}
            <Controller
              name="body"
              control={form.control}
              render={({ field, fieldState }) => (
                <>
                  <Field data-spacing-field>
                    <FieldLabel htmlFor={fieldId} className="sr-only">
                      {fieldLabel}
                    </FieldLabel>
                    <Textarea
                      id={fieldId}
                      disabled={isPending}
                      autoFocus={focusOnMount}
                      aria-invalid={fieldState.invalid}
                      placeholder={placeholder}
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        if (draftPost) {
                          try {
                            writeCommentDraft(
                              sessionStorage,
                              draftPost,
                              replyToId,
                              event.target.value,
                            );
                          } catch {
                            /* storage is optional */
                          }
                        }
                      }}
                      onFocus={() => setFocused(true)}
                      onBlur={() => {
                        setFocused(false);
                        field.onBlur();
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          (event.ctrlKey || event.metaKey) &&
                          isAuthenticated &&
                          !replyUnavailable &&
                          !isPending
                        ) {
                          event.preventDefault();
                          void form.handleSubmit(onSubmit)();
                        }
                      }}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {(focused || field.value.length > 0) && (
                      <p className="type-supporting text-muted-foreground">
                        {field.value.length} / 1000
                      </p>
                    )}
                    <div className="ml-auto flex items-center gap-2">
                      {onCancelReply && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={onCancelReply}
                        >
                          Cancel
                        </Button>
                      )}
                      {isAuthenticated && (
                        <Button disabled={isPending || replyUnavailable}>
                          {isPending ? (
                            <>
                              <Loader2 className="animate-spin size-4" />
                              <span className="ml-2">Posting...</span>
                            </>
                          ) : (
                            <span>{submitLabel}</span>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            />
          </div>
        </div>
      </form>
      {alternateDrafts.length > 0 && draftPost && (
        <div className="type-supporting">
          <p>You have another draft</p>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => {
              const current = form.getValues("body");
              const next = [
                ...alternateDrafts.slice(1),
                ...(current ? [current] : []),
              ];
              try {
                writeCommentDraft(
                  sessionStorage,
                  draftPost,
                  alternateKey,
                  next.length ? JSON.stringify(next) : "",
                );
                writeCommentDraft(
                  sessionStorage,
                  draftPost,
                  replyToId,
                  alternateDrafts[0],
                );
              } catch {
                return;
              }
              form.setValue("body", alternateDrafts[0]);
              setAlternateDrafts(next);
            }}
          >
            Use this draft
          </Button>
        </div>
      )}
      {!isAuthenticated && (
        <div className="flex items-center gap-inline type-supporting text-muted-foreground">
          <span>Sign in to join the conversation.</span>
          <Button
            variant="link"
            className="h-auto p-0 text-foreground underline hover:text-primary"
            onClick={() =>
              router.push(buildAuthHref("/auth/login", returnTo()))
            }
          >
            Sign in
          </Button>
          <Button
            variant="link"
            className="h-auto p-0 text-foreground underline hover:text-primary"
            onClick={() =>
              router.push(buildAuthHref("/auth/sign-up", returnTo()))
            }
          >
            Sign up
          </Button>
        </div>
      )}
    </>
  );
}
