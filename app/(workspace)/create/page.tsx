"use client";

import { draftPostSchema, publishPostSchema } from "@/schemas/blog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { PostTagSelector } from "@/components/web/PostTagSelector";
import type { BlockNoteDocument, PostBlock } from "@/lib/post-content";
import { extractImageStorageIds, parsePostBody } from "@/lib/post-content";
import {
  parseCanonicalDocument,
  getProposalEqualityKey,
  type CanonicalProposal,
} from "@/lib/write-contract";
import {
  clearDraftRecovery,
  readDraftRecovery,
  accountRecoveryKey,
} from "@/lib/draft-recovery";
import {
  hasUnsavedAuthoringWork,
  isEffectivelyEmptyProposal,
} from "@/lib/authoring-unsaved-work";
import {
  useAuthoringExit,
  type ExitRegistration,
} from "@/components/web/AuthoringExitProvider";
import type { ExitSaveResult } from "@/lib/authoring-exit-policy";
import { useBlockNoteFileUpload } from "@/lib/use-inline-image-upload";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useAction,
  useConvex,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";
import { getEditorCapabilities, resolveEditorMode } from "./editorMode";
import {
  coverRetryDelayMs,
  type CoverLookup,
} from "./_components/coverResolution";
import CoverAuthoring from "./_components/CoverAuthoring";
import { compressCoverImage } from "./_components/compressCoverImage";
import { CreateScrollbar } from "./_components/CreateScrollbar";
import DocumentStudio from "./_components/DocumentStudio";
import { EditorAbandonDialog } from "./_components/EditorAbandonDialog";
import MediaAuthoring, { type MediaAsset } from "./_components/MediaAuthoring";
import {
  getCoverRecoveryBlocker,
  getReviewBlocker,
  getCoverPublicationBlocker,
  getHydratedCoverRecovery,
  getReviewSubmitBlock,
  REVIEW_BLOCKER_MESSAGES,
  type CoverRecoveryState,
} from "./_components/reviewReadiness";
import ReviewSurface from "./_components/ReviewSurface";
import {
  buildSnapshotSubmission,
  captureReviewedSnapshot,
  type ReviewedSnapshot,
  type ReviewSubmission,
} from "./_components/reviewSnapshot";
import { useDraftRecovery } from "./_components/useDraftRecovery";
import {
  useWritingSession,
  type WritingSessionTarget,
} from "./_components/useWritingSession";
import { useWorkspacePreview } from "../_components/WorkspacePreviewContext";
import type { PostBodyEditorHandle } from "./_components/PostBodyEditor";

const PostBodyEditor = dynamic(() => import("./_components/PostBodyEditor"), {
  ssr: false,
  loading: () => <div className="min-h-96" aria-hidden="true" />,
});

const emptyDocument: BlockNoteDocument = {
  format: "blocknote@1",
  blocks: [],
};

// Matches the server's per-query batch cap in `getOwnedMediaUrls`.
const RESOLVE_MEDIA_BATCH = 100;

/** Titles are single line: pasted line breaks collapse to spaces. */
function normalizeTitle(value: string) {
  return value.replace(/\s*[\r\n]+\s*/g, " ");
}

type PostFormInput = z.input<typeof draftPostSchema>;
type PostFormOutput = z.output<typeof draftPostSchema>;
type SubmitMode = "draft" | "publish";

function toLiveSubmission(
  values: PostFormOutput,
  coverStorageId?: string,
): ReviewSubmission {
  return {
    title: values.title,
    body: JSON.stringify(values.content),
    content: values.content,
    tags: [...values.tags],
    ...(values.image && { coverFile: values.image }),
    ...(coverStorageId && { existingCoverStorageId: coverStorageId }),
  };
}

function collectInlineMedia(
  blocks: BlockNoteDocument["blocks"],
  resolvedImageUrls: Record<string, string | null>,
): MediaAsset[] {
  const assets: MediaAsset[] = [];
  const visit = (items: BlockNoteDocument["blocks"]) => {
    for (const block of items) {
      const source = block.props?.source;
      if (
        (block.type === "image" ||
          block.type === "audio" ||
          block.type === "video") &&
        typeof source === "object" &&
        source !== null &&
        !Array.isArray(source) &&
        (source as { kind?: unknown }).kind === "storage" &&
        typeof (source as { id?: unknown }).id === "string"
      ) {
        const storageId = (source as { id: string }).id;
        const url = resolvedImageUrls[storageId];
        const props = block.props ?? {};
        const unavailable = url === null;
        assets.push({
          id: storageId,
          kind: "inline",
          mediaType:
            block.type === "audio"
              ? "audio"
              : block.type === "video"
                ? "video"
                : "image",
          status: unavailable ? "failed" : url ? "resolved" : "finalizing",
          ...(unavailable && {
            error: "This media is no longer available. Re-upload or remove it.",
          }),
          ...(url && { url }),
          fileName: typeof props.name === "string" ? props.name : "",
        });
      }
      if (block.children?.length) visit(block.children);
    }
  };
  visit(blocks);
  return assets;
}

/**
 * The silent local draft for a session, if one holds real work. Empty snapshots
 * are cleared so they never re-open an empty editor.
 */
function readRecoveredDraft(sessionKey: string): {
  document: BlockNoteDocument;
  proposal: CanonicalProposal;
  savedAt: number;
} | null {
  if (sessionKey.startsWith("published-edit:")) {
    clearDraftRecovery(sessionKey);
    return null;
  }
  const snapshot = readDraftRecovery(sessionKey);
  if (!snapshot) return null;
  if (isEffectivelyEmptyProposal(snapshot.proposal)) {
    clearDraftRecovery(sessionKey);
    return null;
  }
  const document = parseCanonicalDocument(snapshot.proposal.body);
  if (!document) return null;
  return {
    document,
    proposal: snapshot.proposal,
    savedAt: snapshot.savedAt,
  };
}

/**
 * Replaces or removes a storage-backed media source in a canonical document,
 * backing the inline-media Retry and Remove actions.
 */
function mapDocumentMediaSource(
  document: BlockNoteDocument,
  sourceId: string,
  replacementId: string | null,
): BlockNoteDocument {
  const isSource = (value: unknown) =>
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    (value as { kind?: unknown }).kind === "storage" &&
    (value as { id?: unknown }).id === sourceId;

  const mapBlocks = (blocks: PostBlock[]): PostBlock[] =>
    blocks.flatMap((block) => {
      const props = block.props ?? {};
      if (isSource(props.source)) {
        if (replacementId === null) return [];
        return [
          {
            ...block,
            props: {
              ...props,
              source: { kind: "storage", id: replacementId },
            },
          },
        ];
      }
      if (block.children?.length) {
        return [{ ...block, children: mapBlocks(block.children) }];
      }
      return [block];
    });

  return { ...document, blocks: mapBlocks(document.blocks) };
}

/**
 * Resolves storage-backed media in a restored recovery document back to URLs.
 * A refresh drops the client's object URLs, so the server is asked which ids
 * the caller still owns. Unresolved ids become `null`, which `collectInlineMedia`
 * maps to a failed asset so Review shows recovery guidance instead of being
 * stuck "finalizing" forever.
 */
async function resolveRecoveredMediaUrls(
  convex: ReturnType<typeof useConvex>,
  document: BlockNoteDocument,
  base: Record<string, string | null>,
): Promise<Record<string, string | null>> {
  const storageIds = extractImageStorageIds(
    document.blocks as Parameters<typeof extractImageStorageIds>[0],
  );
  if (storageIds.length === 0) return base;

  // Default every requested id to null until the server resolves it, so a
  // failed or partial query still marks the asset unavailable rather than
  // leaving it "finalizing" and blocking Review forever.
  const urls: Record<string, string | null> = { ...base };
  for (const storageId of storageIds) {
    urls[storageId] = base[storageId] ?? null;
  }

  try {
    for (
      let start = 0;
      start < storageIds.length;
      start += RESOLVE_MEDIA_BATCH
    ) {
      const batch = storageIds.slice(start, start + RESOLVE_MEDIA_BATCH);
      const resolved = await convex.query(
        api.sessionMediaClaims.getOwnedMediaUrls,
        { storageIds: batch as Id<"_storage">[] },
      );
      for (const { storageId, url } of resolved) {
        urls[storageId] = url;
      }
    }
  } catch {
    // Keep the null defaults for anything the server could not resolve.
  }
  return urls;
}

/**
 * Resolves one owned storage id to its display URL. Returns null when the
 * server cannot resolve it, so a recovered cover can surface an explicit
 * failure instead of silently disappearing.
 */
async function lookupOwnedCoverUrl(
  convex: ReturnType<typeof useConvex>,
  storageId: Id<"_storage">,
): Promise<CoverLookup> {
  try {
    const resolved = await convex.query(
      api.sessionMediaClaims.getOwnedMediaUrls,
      { storageIds: [storageId] },
    );
    const url = resolved[0]?.url ?? null;
    return url ? { status: "resolved", url } : { status: "missing" };
  } catch {
    // A rejected query says nothing about the file. Treat it as transient so
    // the caller retries instead of declaring the cover broken.
    return { status: "unavailable" };
  }
}

/**
 * Renders the authenticated blog post creation page.
 *
 * Redirects unauthenticated users to the login page and displays a loading state while authentication is unresolved.
 *
 * @returns The blog post creation interface
 */
export default function CreateRoute() {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const currentUser = useQuery(
    api.users.getCurrentUser,
    !isAuthLoading && isAuthenticated ? {} : "skip",
  );
  if (isAuthLoading || !isAuthenticated || currentUser === undefined)
    return (
      <div role="status" className="py-12 text-center">
        Loading editor…
      </div>
    );
  if (!currentUser)
    return (
      <p role="alert">Your profile is unavailable. Please sign in again.</p>
    );

  return (
    <>
      <CreateScrollbar />
      <Suspense
        fallback={
          <div
            className="flex justify-center py-12"
            role="status"
            aria-label="Loading editor"
          >
            <Loader2 className="size-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <CreateEditor key={currentUser.userId} currentUser={currentUser} />
      </Suspense>
    </>
  );
}

function CreateEditor({
  currentUser,
}: {
  currentUser: { userId: string; displayName: string; avatarUrl?: string };
}) {
  const ownerId = currentUser.userId;
  const convex = useConvex();
  const activeUploadsRef = useRef(0);
  const [activeUploads, setActiveUploads] = useState(0);
  const trackUploadActivity = useCallback((delta: 1 | -1) => {
    activeUploadsRef.current += delta;
    setActiveUploads(activeUploadsRef.current);
  }, []);
  const { uploadFile } = useBlockNoteFileUpload({
    onUploadActivityChange: trackUploadActivity,
  });
  const [isPending, startTransition] = useTransition();
  const [publishedDraft, setPublishedDraft] = useState<string>();
  const [draftId, setDraftId] = useState<Id<"posts"> | undefined>();
  const [coverStorageId, setCoverStorageId] = useState<Id<"_storage">>();
  const [coverImageUrl, setCoverImageUrl] = useState<string | undefined>();
  const [coverRecovery, setCoverRecovery] = useState<CoverRecoveryState | null>(
    null,
  );
  const coverResolutionGeneration = useRef(0);
  const coverRetryRef = useRef<{
    storageId: Id<"_storage">;
    sessionKey: string;
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const [reviewSnapshot, setReviewSnapshot] = useState<ReviewedSnapshot | null>(
    null,
  );
  const coverObjectUrlRef = useRef<string | undefined>(undefined);
  const [acceptedTargetError, setAcceptedTargetError] = useState<{
    targetKey: string;
    message: string;
  }>();
  const [initialContent, setInitialContent] = useState<BlockNoteDocument>();
  const [resolvedImageUrls, setResolvedImageUrls] = useState<
    Record<string, string | null>
  >({});
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedDraftId = searchParams.get("draftId");
  const requestedEditPostId = searchParams.get("editPostId");
  const requestedEditorMode = resolveEditorMode({
    draftId: requestedDraftId ?? undefined,
    editPostId: requestedEditPostId ?? undefined,
  });
  const requestedTargetId =
    requestedEditorMode.mode === "invalid" ? undefined : requestedEditorMode.id;
  const createPendingUpload = useMutation(
    api.pendingUploads.createPendingUpload,
  );
  const finalizePendingUpload = useAction(
    api.pendingUploads.finalizePendingUpload,
  );
  const cleanupPendingUploads = useMutation(api.pendingUploads.cleanupPending);
  const claimSessionMedia = useMutation(api.sessionMediaClaims.claim);
  const renewSessionMedia = useMutation(api.sessionMediaClaims.renew);
  const releaseSessionMedia = useMutation(api.sessionMediaClaims.release);
  const saveDraft = useMutation(api.posts.saveDraft);
  const publishPost = useMutation(api.posts.publishPost);
  const updatePublishedPost = useMutation(api.posts.updatePublishedPost);
  const reserveAttempt = useMutation(api.writeAttempts.reserveAttempt);
  const reconcileAttempt = useMutation(api.writeAttempts.reconcileAttempt);
  const { register: registerExit } = useAuthoringExit();
  const exitRegistrationRef = useRef<ExitRegistration | null>(null);
  const exitListeners = useRef(new Set<() => void>());
  const exitSaveCompletion = useRef<{
    resolve: (result: ExitSaveResult) => void;
    result?: ExitSaveResult;
  } | null>(null);
  const reconciliationCompletion = useRef<(() => void) | null>(null);
  const attemptedWrite = useRef<{
    attemptId: Id<"writeAttempts">;
    sessionKey: string;
    proposal: CanonicalProposal & { imageStorageId?: Id<"_storage"> };
  } | null>(null);
  const inlineSessions = useRef(
    new Map<Id<"pendingUploads">, Id<"_storage">>(),
  );
  const clearedCoverSelection = useRef<File | undefined>(undefined);
  const selectedCoverRef = useRef<File | undefined>(undefined);
  // Live removal flag for save completions: their callbacks close over stale
  // render state, but a cover removed during a save must survive it.
  const coverRemovedLiveRef = useRef(false);
  const claimedMedia = useRef(new Set<Id<"_storage">>());
  const pendingClaims = useRef(new Set<Id<"_storage">>());
  const [recoveryNonce, setRecoveryNonce] = useState(0);
  const [historyResetKey, setHistoryResetKey] = useState(0);
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [abandonError, setAbandonError] = useState<string | null>(null);
  const [abandonPending, setAbandonPending] = useState(false);
  const abandonInFlight = useRef(false);
  const abandonButtonRef = useRef<HTMLButtonElement>(null);
  const resettingTargetRef = useRef<string | null>(null);
  const recoveryGenerationRef = useRef(0);

  const form = useForm<PostFormInput, undefined, PostFormOutput>({
    resolver: zodResolver(draftPostSchema),
    defaultValues: {
      title: "",
      content: emptyDocument,
      tags: [],
      image: undefined,
    },
  });

  const [sessionState, dispatchSession] = useWritingSession(
    requestedEditorMode.mode === "invalid" ? "new" : requestedEditorMode.mode,
    requestedTargetId,
  );
  const editorMode = {
    mode: sessionState.editorMode,
    id: sessionState.targetId,
  };
  const reviewing = sessionState.presentation === "review";
  const { setIsPreview } = useWorkspacePreview();

  useEffect(() => {
    setIsPreview(reviewing);
    return () => setIsPreview(false);
  }, [reviewing, setIsPreview]);

  const activeTarget: WritingSessionTarget = {
    editorMode: editorMode.mode,
    id: editorMode.id,
  };
  const capabilities = getEditorCapabilities(editorMode.mode);
  const hydratedDraft = useQuery(
    api.posts.getDraftById,
    activeTarget.editorMode === "draft" && activeTarget.id
      ? { draftId: activeTarget.id }
      : "skip",
  );
  const hydratedPublishedPost = useQuery(
    api.posts.getPublishedPostForEditing,
    activeTarget.editorMode === "published-edit" && activeTarget.id
      ? { postId: activeTarget.id }
      : "skip",
  );
  const pendingDraft = useQuery(
    api.posts.getDraftById,
    sessionState.pendingTarget?.editorMode === "draft" &&
      sessionState.pendingTarget.id
      ? { draftId: sessionState.pendingTarget.id }
      : "skip",
  );
  const pendingPublishedPost = useQuery(
    api.posts.getPublishedPostForEditing,
    sessionState.pendingTarget?.editorMode === "published-edit" &&
      sessionState.pendingTarget.id
      ? { postId: sessionState.pendingTarget.id }
      : "skip",
  );
  const watchedValues = useWatch({ control: form.control });
  const inlineMedia = useMemo(
    () =>
      collectInlineMedia(
        watchedValues.content?.blocks ?? [],
        resolvedImageUrls,
      ),
    [resolvedImageUrls, watchedValues.content],
  );
  const tagCount = (watchedValues.tags ?? []).length;
  const detailsSummary =
    tagCount === 0 && inlineMedia.length === 0
      ? "No tags or media yet."
      : `${tagCount} ${tagCount === 1 ? "tag" : "tags"} · ${inlineMedia.length} ${
          inlineMedia.length === 1 ? "media item" : "media items"
        }`;
  const coverMedia = useMemo<MediaAsset | null>(() => {
    const selected = watchedValues.image;
    if (selected instanceof File) {
      return {
        id: "cover-selection",
        kind: "cover",
        mediaType: "image",
        status: "choosing",
        fileName: selected.name,
        ...(coverImageUrl && { url: coverImageUrl }),
      };
    }
    if (!coverStorageId) return null;
    return {
      id: coverStorageId,
      kind: "cover",
      mediaType: "image",
      status: "resolved",
      ...(coverImageUrl && { url: coverImageUrl }),
      ...(coverRecovery && {
        fileName: "Saved cover",
        statusNote:
          coverRecovery === "resolving"
            ? "Loading cover preview"
            : "Cover preview unavailable",
      }),
    };
  }, [coverImageUrl, coverRecovery, coverStorageId, watchedValues.image]);
  const proposal = useMemo<CanonicalProposal>(
    () => ({
      title: watchedValues.title ?? "",
      body: JSON.stringify(watchedValues.content ?? emptyDocument),
      tags: [...(watchedValues.tags ?? [])],
      ...(coverStorageId && { imageStorageId: coverStorageId }),
    }),
    [
      coverStorageId,
      watchedValues.content,
      watchedValues.tags,
      watchedValues.title,
    ],
  );
  const hydratedSessionKey = useRef<string | undefined>(undefined);
  const activeSessionKeyRef = useRef<string | undefined>(undefined);
  const bodyEditorRef = useRef<PostBodyEditorHandle>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hasFocusedTitleRef = useRef(false);
  const reviewEntryRef = useRef<HTMLButtonElement>(null);
  const coverActionRef = useRef<HTMLButtonElement>(null);
  const focusCoverOnEditRef = useRef(false);
  const reviewBackRef = useRef<HTMLButtonElement>(null);
  const wasReviewingRef = useRef(reviewing);
  // The title wraps instead of scrolling: keep the textarea height in sync
  // with its content, including when returning from the hidden Review view and
  // when a viewport change rewraps the text at a new width.
  useEffect(() => {
    const element = titleTextareaRef.current;
    if (!element) return;
    const resize = () => {
      if (element.offsetParent === null) return;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    };
    resize();
    let lastWidth = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === lastWidth) return;
      lastWidth = element.clientWidth;
      resize();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [watchedValues.title, sessionState.presentation]);
  // Entering and leaving Review replaces the focused control with the other
  // view's action row. Move focus to the replacement control so a keyboard
  // transition keeps a visible focus position.
  useEffect(() => {
    if (wasReviewingRef.current === reviewing) return;
    wasReviewingRef.current = reviewing;
    if (reviewing) {
      reviewBackRef.current?.focus();
    } else {
      if (focusCoverOnEditRef.current) {
        focusCoverOnEditRef.current = false;
        coverActionRef.current?.focus();
        return;
      }
      const reviewControl = reviewEntryRef.current;
      if (
        reviewControl &&
        !reviewControl.matches(":disabled, [aria-disabled='true']")
      ) {
        reviewControl.focus();
      } else {
        // A confirmed target switch can leave Review disabled while Back is
        // still available. Return to the enabled title instead of the body.
        titleTextareaRef.current?.focus();
      }
    }
  }, [reviewing]);
  const claimRecoveredMedia = useCallback(
    (urls: Record<string, string | null>) => {
      const sessionId = activeSessionKeyRef.current ?? "new:new";
      for (const [storageId, url] of Object.entries(urls)) {
        if (!url) continue;
        void Promise.resolve(
          claimSessionMedia({
            sessionId,
            storageId: storageId as Id<"_storage">,
          }),
        ).catch(() => {
          // Re-claiming is best effort; the resolved URL still renders.
        });
      }
    },
    [claimSessionMedia],
  );
  /**
   * Resolves a recovered cover URL under an explicit hold. A missing file
   * fails immediately; a rejected query is treated as transient and retried
   * with backoff, and again on focus or reconnect. The generation guard makes a
   * late result a no-op after any later target adoption, cover selection, or
   * removal, and the session guard covers a target change.
   */
  const clearCoverRetry = useCallback(() => {
    const retry = coverRetryRef.current;
    if (retry?.timer !== undefined) clearTimeout(retry.timer);
    coverRetryRef.current = null;
  }, []);

  const runCoverLookup = useCallback(
    (storageId: Id<"_storage">, sessionKey: string, attempt: number) => {
      const generation = coverResolutionGeneration.current;
      void lookupOwnedCoverUrl(convex, storageId).then((result) => {
        if (coverResolutionGeneration.current !== generation) return;
        if (hydratedSessionKey.current !== sessionKey) return;
        if (result.status === "resolved") {
          clearCoverRetry();
          setCoverImageUrl(result.url);
          setCoverRecovery(null);
          return;
        }
        if (result.status === "missing") {
          clearCoverRetry();
          setCoverRecovery("failed");
          return;
        }
        const delay = coverRetryDelayMs(attempt);
        if (delay === null) {
          clearCoverRetry();
          setCoverRecovery("failed");
          return;
        }
        const timer = setTimeout(() => {
          runCoverLookup(storageId, sessionKey, attempt + 1);
        }, delay);
        coverRetryRef.current = { storageId, sessionKey, timer };
      });
    },
    [clearCoverRetry, convex],
  );

  const startRecoveredCoverResolution = useCallback(
    (storageId: Id<"_storage">, sessionKey: string) => {
      clearCoverRetry();
      coverResolutionGeneration.current += 1;
      setCoverRecovery("resolving");
      coverRetryRef.current = { storageId, sessionKey };
      runCoverLookup(storageId, sessionKey, 0);
    },
    [clearCoverRetry, runCoverLookup],
  );

  useEffect(() => {
    if (coverRecovery !== "resolving") return;
    const retryNow = () => {
      const context = coverRetryRef.current;
      if (!context) return;
      if (context.timer !== undefined) clearTimeout(context.timer);
      runCoverLookup(context.storageId, context.sessionKey, 0);
    };
    window.addEventListener("focus", retryNow);
    window.addEventListener("online", retryNow);
    return () => {
      window.removeEventListener("focus", retryNow);
      window.removeEventListener("online", retryNow);
    };
  }, [coverRecovery, runCoverLookup]);

  useEffect(() => clearCoverRetry, [clearCoverRetry]);
  const requestedTarget = useMemo(
    () =>
      requestedEditorMode.mode === "invalid"
        ? undefined
        : {
            editorMode: requestedEditorMode.mode,
            id: requestedTargetId,
          },
    [requestedEditorMode.mode, requestedTargetId],
  );

  useEffect(() => {
    const requestedKey = requestedTarget
      ? `${requestedTarget.editorMode}:${requestedTarget.id ?? "new"}`
      : "invalid";
    if (resettingTargetRef.current !== null) {
      if (resettingTargetRef.current === requestedKey) return;
      resettingTargetRef.current = null;
    }
    const recoveryGeneration = recoveryGenerationRef.current;
    if (!requestedTarget) {
      if (sessionState.pendingTarget) {
        dispatchSession({ type: "rejectTarget" });
      }
      return;
    }

    const activeSessionKey = `${sessionState.editorMode}:${
      sessionState.targetId ?? "new"
    }`;
    const pendingTarget = sessionState.pendingTarget;
    const pendingSessionKey = pendingTarget
      ? `${pendingTarget.editorMode}:${pendingTarget.id ?? "new"}`
      : undefined;

    // A hydrated or adopted target replaces the active session's cover state, so
    // drop any residual selected cover file. Otherwise the transition guard
    // keeps prompting about a cover that no longer belongs to the form.
    const resetCoverSelectionRefs = () => {
      selectedCoverRef.current = undefined;
      clearedCoverSelection.current = undefined;
      if (coverObjectUrlRef.current) {
        URL.revokeObjectURL(coverObjectUrlRef.current);
        coverObjectUrlRef.current = undefined;
      }
      // Any target adoption invalidates an in-flight recovered-cover lookup so
      // a late result cannot overwrite the newly loaded cover state.
      coverResolutionGeneration.current += 1;
      clearCoverRetry();
      setCoverRecovery(null);
    };

    if (pendingTarget && pendingSessionKey !== activeSessionKey) {
      if (pendingTarget.editorMode === "new") {
        form.reset({
          title: "",
          content: emptyDocument,
          tags: [],
          image: undefined,
        });
        dispatchSession({ type: "acceptTarget", target: pendingTarget });
        dispatchSession({
          type: "loadLatest",
          proposal: {
            title: "",
            body: JSON.stringify(emptyDocument),
            tags: [],
          },
        });
        setAcceptedTargetError(undefined);
        setDraftId(undefined);
        resetCoverSelectionRefs();
        setCoverStorageId(undefined);
        setCoverImageUrl(undefined);
        setInitialContent(emptyDocument);
        setResolvedImageUrls({});
        hydratedSessionKey.current = pendingSessionKey;
        return;
      }

      const pendingData =
        pendingTarget.editorMode === "draft"
          ? pendingDraft
          : pendingPublishedPost;
      if (pendingData === undefined) return;
      if (pendingData === null) {
        dispatchSession({ type: "rejectTarget" });
        setAcceptedTargetError({
          targetKey: pendingSessionKey!,
          message: "The requested document is unavailable.",
        });
        return;
      }

      const parsed = parsePostBody(pendingData.body);
      if (parsed.kind !== "structured") {
        dispatchSession({ type: "rejectTarget" });
        setAcceptedTargetError({
          targetKey: pendingSessionKey!,
          message: "The requested document is unavailable.",
        });
        return;
      }

      const latestProposal: CanonicalProposal = {
        title: pendingData.title,
        body: JSON.stringify(parsed.document),
        tags: [...pendingData.tags],
        ...(pendingData.imageStorageId && {
          imageStorageId: pendingData.imageStorageId,
        }),
      };
      form.reset({
        title: pendingData.title,
        content: parsed.document,
        tags: pendingData.tags as PostFormInput["tags"],
        image: undefined,
      });
      const adoptedTarget: WritingSessionTarget =
        pendingTarget.editorMode === "draft" && pendingDraft?.sourcePostId
          ? { editorMode: "published-edit", id: pendingDraft.sourcePostId }
          : pendingTarget;
      if (adoptedTarget !== pendingTarget) {
        resettingTargetRef.current = `${requestedTarget.editorMode}:${requestedTarget.id ?? "new"}`;
        router.replace(
          `/create?editPostId=${encodeURIComponent(adoptedTarget.id!)}`,
          { scroll: false },
        );
      }
      dispatchSession({ type: "acceptTarget", target: adoptedTarget });
      dispatchSession({
        type: "loadLatest",
        proposal: latestProposal,
        expectedUpdatedAt: pendingData.updatedAt,
        expectedPendingDraftId:
          adoptedTarget.editorMode === "published-edit"
            ? pendingTarget.editorMode === "draft"
              ? pendingData._id
              : (pendingPublishedPost?.pendingDraftId ?? null)
            : undefined,
      });
      setAcceptedTargetError(undefined);
      if (adoptedTarget.editorMode === "draft") setDraftId(pendingData._id);
      else setDraftId(undefined);
      resetCoverSelectionRefs();
      setCoverStorageId(pendingData.imageStorageId ?? undefined);
      setCoverImageUrl(pendingData.imageUrl ?? undefined);
      setCoverRecovery(
        getHydratedCoverRecovery(
          pendingData.imageStorageId,
          pendingData.imageUrl,
        ),
      );
      setInitialContent(parsed.document);
      setResolvedImageUrls(
        Object.fromEntries(
          pendingData.inlineImages.map(({ storageId, url }) => [
            storageId,
            url,
          ]),
        ),
      );
      hydratedSessionKey.current = `${adoptedTarget.editorMode}:${adoptedTarget.id ?? "new"}`;
      return;
    }

    const requestedSessionKey = `${requestedTarget.editorMode}:${
      requestedTarget.id ?? "new"
    }`;
    if (requestedSessionKey !== activeSessionKey) {
      dispatchSession({ type: "requestTarget", target: requestedTarget });
      if (!sessionState.dirty) hydratedSessionKey.current = undefined;
      return;
    }

    const sessionKey = activeSessionKey;
    if (hydratedSessionKey.current === sessionKey) return;
    if (sessionState.dirty) return;
    resetCoverSelectionRefs();

    if (editorMode.mode === "new") {
      dispatchSession({
        type: "establishBaseline",
        proposal: {
          title: "",
          body: JSON.stringify(emptyDocument),
          tags: [],
        },
      });
      setDraftId(undefined);
      const recovered = readRecoveredDraft(
        accountRecoveryKey(ownerId, sessionKey),
      );
      if (recovered) {
        form.reset({
          title: recovered.proposal.title,
          content: recovered.document,
          tags: recovered.proposal.tags as PostFormInput["tags"],
          image: undefined,
        });
        const recoveredCoverStorageId = recovered.proposal.imageStorageId as
          | Id<"_storage">
          | undefined;
        setCoverStorageId(recoveredCoverStorageId);
        setCoverImageUrl(undefined);
        if (recoveredCoverStorageId) {
          startRecoveredCoverResolution(recoveredCoverStorageId, sessionKey);
        }
        setInitialContent(recovered.document);
        void resolveRecoveredMediaUrls(convex, recovered.document, {}).then(
          (urls) => {
            if (
              hydratedSessionKey.current !== sessionKey ||
              recoveryGenerationRef.current !== recoveryGeneration
            )
              return;
            setResolvedImageUrls(urls);
            claimRecoveredMedia(urls);
            setRecoveryNonce((nonce) => nonce + 1);
          },
        );
      } else {
        form.reset({
          title: "",
          content: emptyDocument,
          tags: [],
          image: undefined,
        });
        setCoverStorageId(undefined);
        setCoverImageUrl(undefined);
        setInitialContent(emptyDocument);
        setResolvedImageUrls({});
      }
      hydratedSessionKey.current = sessionKey;
      return;
    }

    const target =
      editorMode.mode === "draft" ? hydratedDraft : hydratedPublishedPost;
    if (editorMode.mode === "draft" && hydratedDraft?.sourcePostId) {
      const id = hydratedDraft.sourcePostId;
      resettingTargetRef.current = requestedSessionKey;
      dispatchSession({
        type: "acceptTarget",
        target: { editorMode: "published-edit", id },
      });
      setDraftId(undefined);
      router.replace(`/create?editPostId=${encodeURIComponent(id)}`, {
        scroll: false,
      });
      return;
    }
    if (
      (editorMode.mode !== "draft" && editorMode.mode !== "published-edit") ||
      target === undefined
    ) {
      return;
    }
    if (target === null) {
      return;
    }

    const parsed = parsePostBody(target.body);
    if (parsed.kind !== "structured") {
      return;
    }

    const serverProposal: CanonicalProposal = {
      title: target.title,
      body: JSON.stringify(parsed.document),
      tags: target.tags,
      ...(target.imageStorageId && { imageStorageId: target.imageStorageId }),
    };
    dispatchSession({
      type: "establishBaseline",
      proposal: serverProposal,
      expectedUpdatedAt: target.updatedAt,
      expectedPendingDraftId:
        editorMode.mode === "published-edit"
          ? (hydratedPublishedPost?.pendingDraftId ?? null)
          : undefined,
    });
    const serverImages = Object.fromEntries(
      target.inlineImages.map(({ storageId, url }) => [storageId, url]),
    );
    const recovered = readRecoveredDraft(
      accountRecoveryKey(ownerId, sessionKey),
    );
    const serverUpdatedAt =
      typeof target.updatedAt === "number" ? target.updatedAt : 0;
    const matchesServer =
      recovered !== null &&
      getProposalEqualityKey(recovered.proposal) ===
        getProposalEqualityKey(serverProposal);
    // Restore only genuinely newer local work. A snapshot that matches the
    // server, or predates the server's latest save, is stale and must not
    // overwrite edits another client already persisted.
    const useRecovered =
      recovered !== null &&
      !matchesServer &&
      recovered.savedAt > serverUpdatedAt;
    if (recovered && !useRecovered) {
      clearDraftRecovery(accountRecoveryKey(ownerId, sessionKey));
    }

    if (recovered && useRecovered) {
      form.reset({
        title: recovered.proposal.title,
        content: recovered.document,
        tags: recovered.proposal.tags as PostFormInput["tags"],
        image: undefined,
      });
      const recoveredCoverStorageId = recovered.proposal.imageStorageId as
        | Id<"_storage">
        | undefined;
      setCoverStorageId(recoveredCoverStorageId);
      setCoverImageUrl(undefined);
      if (recoveredCoverStorageId) {
        const reusedCoverUrl =
          recoveredCoverStorageId === target.imageStorageId &&
          typeof target.imageUrl === "string"
            ? target.imageUrl
            : null;
        if (reusedCoverUrl) {
          setCoverImageUrl(reusedCoverUrl);
        } else {
          startRecoveredCoverResolution(recoveredCoverStorageId, sessionKey);
        }
      }
      setInitialContent(recovered.document);
      void resolveRecoveredMediaUrls(
        convex,
        recovered.document,
        serverImages,
      ).then((urls) => {
        if (
          hydratedSessionKey.current !== sessionKey ||
          recoveryGenerationRef.current !== recoveryGeneration
        )
          return;
        setResolvedImageUrls(urls);
        claimRecoveredMedia(urls);
        setRecoveryNonce((nonce) => nonce + 1);
      });
    } else {
      form.reset({
        title: target.title,
        content: parsed.document,
        tags: target.tags as PostFormInput["tags"],
        image: undefined,
      });
      setCoverStorageId(target.imageStorageId ?? undefined);
      setCoverImageUrl(target.imageUrl ?? undefined);
      setCoverRecovery(
        getHydratedCoverRecovery(target.imageStorageId, target.imageUrl),
      );
      setInitialContent(parsed.document);
      setResolvedImageUrls(serverImages);
    }
    if (editorMode.mode === "draft") setDraftId(target._id);
    hydratedSessionKey.current = sessionKey;
  }, [
    ownerId,
    claimRecoveredMedia,
    startRecoveredCoverResolution,
    clearCoverRetry,
    convex,
    editorMode.mode,
    form,
    hydratedDraft,
    hydratedPublishedPost,
    pendingDraft,
    pendingPublishedPost,
    router,
    sessionState.dirty,
    sessionState.editorMode,
    sessionState.pendingTarget,
    sessionState.targetId,
    dispatchSession,
    requestedTarget,
  ]);

  useEffect(() => {
    if (!sessionState.baseline) return;
    dispatchSession({ type: "setProposal", proposal });
  }, [dispatchSession, proposal, sessionState.baseline]);

  useEffect(() => {
    if (
      clearedCoverSelection.current &&
      watchedValues.image === clearedCoverSelection.current
    ) {
      clearedCoverSelection.current = undefined;
      return;
    }
    const pending = inlineMedia
      .filter(
        (asset) =>
          asset.status === "uploading" || asset.status === "finalizing",
      )
      .map((asset) => asset.id);
    const failed = inlineMedia
      .filter((asset) => asset.status === "failed")
      .map((asset) => asset.id);
    const coverSelected = Boolean(watchedValues.image);
    if (
      sessionState.media.coverSelected === coverSelected &&
      sessionState.media.pending.join("|") === pending.join("|") &&
      sessionState.media.failed.join("|") === failed.join("|")
    )
      return;
    dispatchSession({
      type: "setMedia",
      media: { ...sessionState.media, coverSelected, pending, failed },
    });
  }, [dispatchSession, inlineMedia, sessionState.media, watchedValues.image]);

  useEffect(() => {
    coverRemovedLiveRef.current = sessionState.coverRemoved;
  }, [sessionState.coverRemoved]);

  useEffect(
    () => () => {
      if (coverObjectUrlRef.current) {
        URL.revokeObjectURL(coverObjectUrlRef.current);
      }
    },
    [],
  );

  const target =
    editorMode.mode === "draft"
      ? hydratedDraft
      : editorMode.mode === "published-edit"
        ? hydratedPublishedPost
        : undefined;
  const recovery =
    editorMode.mode === "draft"
      ? {
          message: "That draft is unavailable.",
          label: "Back to Drafts",
          path: "/dashboard/drafts",
        }
      : {
          message: "That published post is unavailable.",
          label: "Back to My Posts",
          path: "/dashboard/published",
        };

  const activeSessionKey = `${editorMode.mode}:${editorMode.id ?? "new"}`;
  activeSessionKeyRef.current = activeSessionKey;

  const draftRecovery = useDraftRecovery({
    sessionKey: accountRecoveryKey(ownerId, activeSessionKey),
    ready: sessionState.baseline !== null,
    dirty: sessionState.dirty,
    proposal,
  });

  useEffect(() => {
    exitRegistrationRef.current = {
      getSession: () => ({
        sessionKey: activeSessionKey,
        mode: editorMode.mode,
        proposal: {
          title: form.getValues("title"),
          body: JSON.stringify(form.getValues("content")),
          tags: [...(form.getValues("tags") ?? [])],
          ...(coverStorageId &&
            !sessionState.coverRemoved && { imageStorageId: coverStorageId }),
        },
        baseline: sessionState.baseline,
        selectedCover: Boolean(form.getValues("image")),
        pendingUploads: activeUploadsRef.current,
        failedMedia: sessionState.media.failed.length > 0,
        saving: isPending || abandonPending,
        uncertain: sessionState.operation.status === "uncertain",
        coverRemoved: sessionState.coverRemoved,
      }),
      flushRecovery: draftRecovery.flush,
      clearRecovery: draftRecovery.abandon,
      resumeRecovery: draftRecovery.resume,
      saveDraft: async () => {
        if (!(await form.trigger()))
          return {
            kind: "failed",
            message: "Check the highlighted fields before saving.",
          };
        const values = draftPostSchema.safeParse(form.getValues());
        if (!values.success)
          return {
            kind: "failed",
            message: "Check the highlighted fields before saving.",
          };
        return onSubmit(
          toLiveSubmission(
            values.data,
            sessionState.coverRemoved ? undefined : coverStorageId,
          ),
          "draft",
        );
      },
      validateTarget: async (requested) => {
        if (requested.editorMode === "new") return { ok: true };
        const document =
          requested.editorMode === "draft"
            ? await convex.query(api.posts.getDraftById, {
                draftId: requested.id ?? "",
              })
            : await convex.query(api.posts.getPublishedPostForEditing, {
                postId: requested.id ?? "",
              });
        return document && parsePostBody(document.body).kind === "structured"
          ? { ok: true }
          : { ok: false, message: "That document is unavailable." };
      },
      adoptTarget: (requested) =>
        dispatchSession({ type: "confirmTarget", target: requested }),
      startFresh: performEditorAbandon,
      cancelUpdate: performEditorAbandon,
      reconcile: async () => {
        const binding = attemptedWrite.current;
        if (!binding || binding.sessionKey !== activeSessionKey)
          throw new Error("No matching save attempt is available.");
        const result = await reconcileAttempt({
          attemptId: binding.attemptId,
          proposal: binding.proposal,
        });
        if (activeSessionKeyRef.current !== binding.sessionKey)
          throw new Error(
            "The writing session changed. Keep editing the current document.",
          );
        if (result.kind === "indeterminate") throw new Error(result.message);
        const settled = new Promise<void>((resolve) => {
          reconciliationCompletion.current = resolve;
        });
        if (result.kind === "succeeded") {
          if (result.status === "draft" && editorMode.mode !== "published-edit")
            setDraftId(result.postId);
          // A cover removed while the save outcome was unresolved is newer
          // than the reconciled attempt; do not restore it.
          if (!coverRemovedLiveRef.current)
            setCoverStorageId(binding.proposal.imageStorageId);
        }
        dispatchSession({
          type: "settleOperation",
          attemptId: binding.attemptId,
          sessionKey: binding.sessionKey,
          outcome:
            result.kind === "succeeded"
              ? {
                  kind: "succeeded",
                  proposal: binding.proposal,
                  expectedUpdatedAt: result.updatedAt,
                  expectedPendingDraftId: result.pendingDraftId ?? null,
                }
              : { kind: "failed", message: result.message },
        });
        await settled;
      },
    };
    for (const notify of exitListeners.current) notify();
  });

  useEffect(
    () =>
      registerExit({
        getSession: () => exitRegistrationRef.current!.getSession(),
        subscribe: (listener) => {
          exitListeners.current.add(listener);
          return () => {
            exitListeners.current.delete(listener);
          };
        },
        flushRecovery: () => exitRegistrationRef.current!.flushRecovery(),
        clearRecovery: () => exitRegistrationRef.current!.clearRecovery(),
        resumeRecovery: () => exitRegistrationRef.current!.resumeRecovery(),
        saveDraft: () => exitRegistrationRef.current!.saveDraft(),
        validateTarget: (requested) =>
          exitRegistrationRef.current!.validateTarget(requested),
        adoptTarget: (requested) =>
          exitRegistrationRef.current!.adoptTarget(requested),
        startFresh: () => exitRegistrationRef.current!.startFresh(),
        cancelUpdate: () => exitRegistrationRef.current!.cancelUpdate(),
        reconcile: () => exitRegistrationRef.current!.reconcile(),
      }),
    [registerExit],
  );

  // Resolve exit saves only after React commits the settled operation and
  // fresh baseline, never merely because startTransition returned.
  useEffect(() => {
    const completion = exitSaveCompletion.current;
    if (!isPending && completion?.result) {
      exitSaveCompletion.current = null;
      completion.resolve(completion.result);
    }
    if (
      sessionState.operation.status === "idle" &&
      reconciliationCompletion.current
    ) {
      const resolve = reconciliationCompletion.current;
      reconciliationCompletion.current = null;
      resolve();
    }
  });

  useEffect(() => {
    draftRecovery.resume();
  }, [recoveryNonce, draftRecovery]);

  const abandonBlocked =
    abandonPending ||
    isPending ||
    sessionState.operation.status !== "idle" ||
    sessionState.authLock === "locked" ||
    sessionState.baseline === null ||
    Boolean(sessionState.pendingTarget) ||
    sessionState.media.pending.length > 0 ||
    activeUploads > 0;

  function performEditorAbandon() {
    if (
      abandonInFlight.current ||
      abandonBlocked ||
      activeUploadsRef.current > 0
    )
      return;
    if (editorMode.mode === "published-edit") {
      const uploads = [...inlineSessions.current].map(
        ([sessionId, storageId]) => ({ sessionId, storageId }),
      );
      if (uploads.length === 0) {
        setAbandonOpen(false);
        router.push("/dashboard/published");
        return;
      }
      abandonInFlight.current = true;
      setAbandonPending(true);
      setAbandonOpen(true);
      setAbandonError(null);
      void (async () => {
        try {
          // One transaction releases this session's claims and cleans the
          // uploads, so a failed request leaves the claims in place and this
          // stays a safe retry. Saved media is excluded from this
          // temporary-upload map, and cleanupPending also refuses
          // consumed/post-associated uploads.
          await cleanupPendingUploads({
            uploads,
            releaseSessionId: activeSessionKey,
          });
          for (const { sessionId, storageId } of uploads) {
            inlineSessions.current.delete(sessionId);
            claimedMedia.current.delete(storageId);
            pendingClaims.current.delete(storageId);
          }
          setAbandonOpen(false);
          router.push("/dashboard/published");
        } catch {
          setAbandonError(
            "Could not clean up temporary uploads. Try again or keep editing.",
          );
        } finally {
          abandonInFlight.current = false;
          setAbandonPending(false);
        }
      })();
      return;
    }
    const result = draftRecovery.abandon();
    if (!result.ok) {
      draftRecovery.resume();
      setAbandonError(
        "Could not clear the recovery copy. Your writing is still here. Try again or keep editing.",
      );
      setAbandonOpen(true);
      return;
    }
    // Clear only this session. A different new-post recovery copy is not ours
    // to discard; hydration is bypassed for this intentional blank session.
    recoveryGenerationRef.current += 1;
    if (requestedTarget && requestedTarget.editorMode !== "new") {
      resettingTargetRef.current = `${requestedTarget.editorMode}:${requestedTarget.id ?? "new"}`;
    }
    const storageIds = [...claimedMedia.current];
    if (storageIds.length > 0) {
      void Promise.resolve(
        releaseSessionMedia({ sessionId: activeSessionKey, storageIds }),
      ).catch(() => undefined);
    }
    claimedMedia.current.clear();
    pendingClaims.current.clear();
    const uploads = [...inlineSessions.current].map(
      ([sessionId, storageId]) => ({ sessionId, storageId }),
    );
    if (uploads.length > 0) {
      void Promise.resolve(cleanupPendingUploads({ uploads })).catch(
        () => undefined,
      );
    }
    inlineSessions.current.clear();
    selectedCoverRef.current = undefined;
    clearedCoverSelection.current = undefined;
    if (coverObjectUrlRef.current)
      URL.revokeObjectURL(coverObjectUrlRef.current);
    coverObjectUrlRef.current = undefined;
    coverResolutionGeneration.current += 1;
    clearCoverRetry();
    setCoverRecovery(null);
    setCoverStorageId(undefined);
    setCoverImageUrl(undefined);
    setDraftId(undefined);
    setReviewSnapshot(null);
    setAcceptedTargetError(undefined);
    setResolvedImageUrls({});
    setInitialContent(emptyDocument);
    form.reset({
      title: "",
      content: emptyDocument,
      tags: [],
      image: undefined,
    });
    dispatchSession({ type: "acceptTarget", target: { editorMode: "new" } });
    dispatchSession({
      type: "establishBaseline",
      proposal: { title: "", body: JSON.stringify(emptyDocument), tags: [] },
    });
    hydratedSessionKey.current = "new:new";
    setRecoveryNonce((nonce) => nonce + 1);
    setHistoryResetKey((key) => key + 1);
    setAbandonOpen(false);
    router.replace("/create", { scroll: false });
  }

  function requestEditorAbandon() {
    if (abandonBlocked || activeUploadsRef.current > 0) return;
    setAbandonError(null);
    const unsaved =
      Boolean(watchedValues.image) ||
      sessionState.media.failed.length > 0 ||
      (sessionState.baseline !== null &&
        hasUnsavedAuthoringWork(proposal, sessionState.baseline));
    if (unsaved) setAbandonOpen(true);
    else performEditorAbandon();
  }

  useEffect(() => {
    const sessionKey = activeSessionKey;
    const renew = () => {
      if (abandonInFlight.current) return;
      const storageIds = [...claimedMedia.current];
      if (storageIds.length === 0) return;
      const isVisible = document.visibilityState === "visible";
      const isActive = document.hasFocus();
      if (!isVisible || !isActive) return;
      // A transient initial claim failure is retried on focus and renewal,
      // independently of the content's actual availability.
      for (const storageId of pendingClaims.current) {
        if (!claimedMedia.current.has(storageId)) continue;
        void claimSessionMedia({ sessionId: sessionKey, storageId })
          .then(() => {
            if (activeSessionKeyRef.current === sessionKey)
              pendingClaims.current.delete(storageId);
          })
          .catch(() => undefined);
      }
      void Promise.resolve(
        renewSessionMedia({
          sessionId: sessionKey,
          storageIds,
          isVisible,
          isActive,
        }),
      ).catch(() => undefined);
    };
    const interval = window.setInterval(renew, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", renew);
    window.addEventListener("focus", renew);
    const claimedStorageIds = claimedMedia.current;
    const pendingStorageIds = pendingClaims.current;
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", renew);
      window.removeEventListener("focus", renew);
      const storageIds = [...claimedStorageIds];
      if (storageIds.length === 0) return;
      void Promise.resolve(
        releaseSessionMedia({ sessionId: sessionKey, storageIds }),
      ).catch(() => undefined);
      claimedStorageIds.clear();
      pendingStorageIds.clear();
    };
  }, [
    activeSessionKey,
    claimSessionMedia,
    releaseSessionMedia,
    renewSessionMedia,
  ]);

  if (requestedEditorMode.mode === "invalid" && !sessionState.dirty) {
    return (
      <DocumentStudio
        mode="invalid"
        state="unavailable"
        status={
          <UnavailableState
            message="This editor request is unavailable."
            recoveryLabel="Back to Dashboard"
            onRecover={() => router.push("/dashboard")}
          />
        }
      />
    );
  }
  const requestedSessionKey = requestedTarget
    ? `${requestedTarget.editorMode}:${requestedTarget.id ?? "new"}`
    : undefined;
  const targetTransition =
    (sessionState.dirty || Boolean(selectedCoverRef.current)) &&
    requestedTarget &&
    requestedSessionKey !== activeSessionKey
      ? requestedTarget
      : undefined;
  const targetError =
    acceptedTargetError && acceptedTargetError.targetKey === requestedSessionKey
      ? acceptedTargetError.message
      : undefined;
  const transitionNotice =
    requestedEditorMode.mode === "invalid" && sessionState.dirty ? (
      <UnavailableState
        message="This editor request is unavailable."
        recoveryLabel="Back to Dashboard"
        onRecover={() => router.push("/dashboard")}
      />
    ) : targetError || sessionState.pendingTarget || targetTransition ? (
      <TargetTransitionNotice
        error={targetError}
        loading={Boolean(sessionState.pendingTarget)}
        onConfirm={
          targetTransition && sessionState.operation.status !== "in-flight"
            ? () =>
                dispatchSession({
                  type: "confirmTarget",
                  target: targetTransition,
                })
            : undefined
        }
      />
    ) : undefined;

  if (editorMode.mode !== "new") {
    // Publishing removes the draft before navigation to Blog completes.
    if (
      target === undefined ||
      (target === null &&
        editorMode.mode === "draft" &&
        (isPending || publishedDraft === editorMode.id))
    ) {
      return (
        <DocumentStudio
          mode={editorMode.mode}
          notice={transitionNotice}
          state="loading"
          status={
            <>
              <Loader2
                className="size-8 animate-spin text-muted-foreground"
                aria-label="Loading document"
              />
              <span className="sr-only">Loading document</span>
            </>
          }
        />
      );
    }

    if (target === null || parsePostBody(target.body).kind !== "structured") {
      return (
        <DocumentStudio
          mode={editorMode.mode}
          state="unavailable"
          status={
            <UnavailableState
              message={recovery.message}
              recoveryLabel={recovery.label}
              onRecover={() => router.push(recovery.path)}
            />
          }
        />
      );
    }
  }

  function onSubmit(
    submission: ReviewSubmission,
    mode: SubmitMode,
  ): Promise<ExitSaveResult> {
    if (sessionState.pendingTarget || isPending || exitSaveCompletion.current)
      return Promise.resolve({
        kind: "failed",
        message: "Wait for the current operation to finish.",
      });
    // A recovered cover that is still resolving or failed blocks publishing
    // and updating. Draft saves stay available so the intent is never lost.
    if (mode === "publish" && coverRecovery)
      return Promise.resolve({
        kind: "failed",
        message: "Resolve the cover before publishing.",
      });
    if (mode === "publish") {
      const publishValues = publishPostSchema.safeParse({
        title: submission.title,
        content: submission.content,
        tags: submission.tags,
        image: submission.coverFile,
      });
      if (!publishValues.success) {
        const issue = publishValues.error.issues[0];
        const field = issue?.path[0];
        if (field === "title" || field === "content") {
          form.setError(field, { message: issue.message });
        } else if (issue) {
          toast.error(issue.message);
        }
        return Promise.resolve({
          kind: "failed",
          message: issue?.message ?? "Invalid content",
        });
      }
    }

    const submittedImage = submission.coverFile;
    const operationSessionKey = `${sessionState.editorMode}:${
      sessionState.targetId ?? "new"
    }`;
    const completed = new Promise<ExitSaveResult>((resolve) => {
      exitSaveCompletion.current = { resolve };
    });
    startTransition(async () => {
      const submitSessions = new Map(inlineSessions.current);
      let draftSaved = false;
      let unconsumedUploads: {
        sessionId: Id<"pendingUploads">;
        storageId: Id<"_storage">;
      }[] = [];
      let mutationSucceeded = false;
      let operationAttemptId: string | undefined;
      let operationSessionKeySettled = false;
      let operationIndeterminate = false;
      try {
        let storageId: Id<"_storage"> | undefined;

        if (submittedImage) {
          const uploadImage = await compressCoverImage(submittedImage);
          const session = await createPendingUpload({});
          const uploadResult = await fetch(session.uploadUrl, {
            method: "POST",
            headers: {
              "Content-Type": uploadImage.type,
            },
            body: uploadImage,
          });

          if (!uploadResult.ok) {
            toast.error("Failed to upload image");
            if (exitSaveCompletion.current)
              exitSaveCompletion.current.result = {
                kind: "failed",
                message: "Failed to upload image",
              };
            return;
          }

          const result = (await uploadResult.json()) as {
            storageId: Id<"_storage">;
          };
          storageId = result.storageId;
          const finalizeResult = await finalizePendingUpload({
            sessionId: session.sessionId,
            storageId,
          });
          if (!finalizeResult.accepted) {
            throw new Error("Invalid inline upload session");
          }
          submitSessions.set(session.sessionId, storageId);
          await claimSessionMedia({
            sessionId: operationSessionKey,
            storageId,
          });
          claimedMedia.current.add(storageId);
        }

        const savedCoverStorageId = (storageId ??
          submission.existingCoverStorageId) as Id<"_storage"> | undefined;
        const referencedStorageIds = new Set([
          ...extractImageStorageIds(submission.content.blocks),
          ...(savedCoverStorageId ? [savedCoverStorageId] : []),
        ]);
        unconsumedUploads = [...submitSessions.entries()]
          .filter(
            ([, currentStorageId]) =>
              !referencedStorageIds.has(currentStorageId),
          )
          .map(([sessionId, currentStorageId]) => ({
            sessionId,
            storageId: currentStorageId,
          }));

        const proposal = {
          title: submission.title,
          body: submission.body,
          tags: submission.tags,
          ...(savedCoverStorageId && { imageStorageId: savedCoverStorageId }),
        };
        const operationKind =
          editorMode.mode === "published-edit" && mode === "publish"
            ? "update-post"
            : mode === "publish"
              ? "publish"
              : "save-draft";
        const operationTarget =
          editorMode.mode === "published-edit"
            ? (sessionState.targetId as Id<"posts">)
            : draftId;
        const reservation = await reserveAttempt({
          // getRandomValues also works on HTTP LAN addresses used for phone previews.
          clientRequestId: Array.from(
            crypto.getRandomValues(new Uint8Array(16)),
            (byte) => byte.toString(16).padStart(2, "0"),
          ).join(""),
          operationKind,
          ...(operationTarget && { postId: operationTarget }),
          ...(sessionState.expectedUpdatedAt !== undefined && {
            expectedUpdatedAt: sessionState.expectedUpdatedAt,
          }),
          ...(editorMode.mode === "published-edit" && {
            expectedPendingDraftId: (sessionState.expectedPendingDraftId ??
              null) as Id<"posts"> | null,
          }),
          proposal,
        });
        dispatchSession({
          type: "beginOperation",
          operation: operationKind,
          attemptId: reservation.attemptId,
          sessionKey: operationSessionKey,
        });
        operationAttemptId = reservation.attemptId;
        attemptedWrite.current = {
          attemptId: reservation.attemptId,
          sessionKey: operationSessionKey,
          proposal,
        };
        const result =
          editorMode.mode === "published-edit" && mode === "publish"
            ? await updatePublishedPost({
                attemptId: reservation.attemptId,
                proposal,
              })
            : mode === "publish"
              ? await publishPost({
                  attemptId: reservation.attemptId,
                  proposal,
                })
              : await saveDraft({
                  attemptId: reservation.attemptId,
                  proposal,
                });
        if (result.kind === "failed") {
          dispatchSession({
            type: "finishOperation",
            attemptId: reservation.attemptId,
            sessionKey: operationSessionKey,
            outcome: { kind: "failed", message: result.message },
          });
          operationSessionKeySettled = true;
          throw new Error(result.message);
        }
        const persistedProposal: CanonicalProposal = {
          title: submission.title,
          body: submission.body,
          tags: [...submission.tags],
          ...(savedCoverStorageId && { imageStorageId: savedCoverStorageId }),
        };
        const isCurrentSession =
          activeSessionKeyRef.current === operationSessionKey;
        // A cover the author removed while this save was running is newer
        // than what was submitted; keep it unsaved instead of restoring it.
        const coverRemovedDuringSave =
          Boolean(savedCoverStorageId) && coverRemovedLiveRef.current;
        if (
          isCurrentSession &&
          submittedImage &&
          form.getValues("image") === submittedImage
        ) {
          clearedCoverSelection.current = submittedImage;
          selectedCoverRef.current = undefined;
          form.setValue("image", undefined, {
            shouldDirty: true,
            shouldTouch: true,
          });
          dispatchSession({
            type: "setMedia",
            media: { ...sessionState.media, coverSelected: false },
          });
        }
        if (isCurrentSession) {
          dispatchSession({
            type: "setProposal",
            proposal: {
              title: form.getValues("title"),
              body: JSON.stringify(form.getValues("content")),
              tags: [...(form.getValues("tags") ?? [])],
              ...(savedCoverStorageId &&
                !coverRemovedDuringSave && {
                  imageStorageId: savedCoverStorageId,
                }),
            },
          });
          // Never erase edits made while the submitted save was in flight.
          // Re-hydrate only when the live body still matches the submission;
          // otherwise the editor keeps the newer content and the baseline
          // adoption marks the session dirty again.
          const liveMatchesSubmission =
            JSON.stringify(form.getValues("content")) ===
            JSON.stringify(submission.content);
          if (liveMatchesSubmission) {
            setHistoryResetKey((key) => key + 1);
            setInitialContent(submission.content);
          }
          setReviewSnapshot(null);
        }
        dispatchSession({
          type: "finishOperation",
          attemptId: reservation.attemptId,
          sessionKey: operationSessionKey,
          outcome: {
            kind: "succeeded",
            proposal: persistedProposal,
            expectedUpdatedAt: result.updatedAt,
            expectedPendingDraftId: result.pendingDraftId ?? null,
          },
        });
        const currentCoverSelection = selectedCoverRef.current;
        if (
          isCurrentSession &&
          currentCoverSelection &&
          currentCoverSelection !== submittedImage
        ) {
          dispatchSession({
            type: "setMedia",
            media: { ...sessionState.media, coverSelected: true },
          });
        }
        operationSessionKeySettled = true;
        if (isCurrentSession) {
          draftSaved = mode === "draft";
          if (result.status === "draft") {
            if (editorMode.mode !== "published-edit") setDraftId(result.postId);
            if (!coverRemovedDuringSave) setCoverStorageId(savedCoverStorageId);
          }
        }
        mutationSucceeded = true;
        if (exitSaveCompletion.current)
          exitSaveCompletion.current.result = { kind: "saved" };

        if (unconsumedUploads.length > 0) {
          try {
            await cleanupPendingUploads({ uploads: unconsumedUploads });
          } catch (cleanupError) {
            console.error("Failed to clean up inline uploads", cleanupError);
          }
        }
        for (const [sessionId, storageId] of submitSessions) {
          if (
            inlineSessions.current.get(sessionId) === storageId &&
            referencedStorageIds.has(storageId)
          ) {
            inlineSessions.current.delete(sessionId);
            claimedMedia.current.delete(storageId);
            pendingClaims.current.delete(storageId);
          }
        }
        if (!isCurrentSession) return;
        if (editorMode.mode === "published-edit" && mode === "publish") {
          toast.success("Post updated successfully!");
          router.push("/dashboard/published");
        } else if (mode === "publish") {
          if (editorMode.mode === "draft") setPublishedDraft(editorMode.id);
          toast.success("Post published successfully!");
          router.push("/blog");
        } else {
          toast.success(
            editorMode.mode === "published-edit"
              ? "Pending update saved as draft."
              : "Draft saved successfully!",
          );
        }
      } catch (error) {
        console.error("Save post failed", error);
        if (operationAttemptId && !operationSessionKeySettled) {
          operationIndeterminate = true;
          dispatchSession({
            type: "finishOperation",
            attemptId: operationAttemptId,
            sessionKey: operationSessionKey,
            outcome: {
              kind: "indeterminate",
              message: "The save result could not be confirmed.",
            },
          });
          operationSessionKeySettled = true;
        }
        if (
          !operationIndeterminate &&
          !mutationSucceeded &&
          (editorMode.mode === "published-edit" ||
            (!draftSaved && unconsumedUploads.length === 0))
        ) {
          unconsumedUploads = [...submitSessions.entries()].map(
            ([sessionId, storageId]) => ({ sessionId, storageId }),
          );
        }
        if (!operationIndeterminate && unconsumedUploads.length > 0) {
          try {
            await cleanupPendingUploads({ uploads: unconsumedUploads });
          } catch (cleanupError) {
            console.error("Failed to clean up inline uploads", cleanupError);
          }
          for (const { sessionId, storageId } of unconsumedUploads) {
            if (inlineSessions.current.get(sessionId) === storageId) {
              inlineSessions.current.delete(sessionId);
            }
          }
        }

        const message = error instanceof Error ? error.message : String(error);
        if (exitSaveCompletion.current)
          exitSaveCompletion.current.result = {
            kind: operationIndeterminate ? "uncertain" : "failed",
            message,
          };
        toast.error(
          message.includes("Inline image expired")
            ? "An inline image expired. Re-upload it and try again."
            : "Failed to save post",
        );
      }
    });
    return completed;
  }

  const coverRemoved = sessionState.coverRemoved;
  const reviewModeLabel =
    editorMode.mode === "published-edit"
      ? "Reviewing update"
      : editorMode.mode === "draft"
        ? "Reviewing draft"
        : "Reviewing new post";
  const reviewBlocker =
    getReviewBlocker(sessionState.media) ??
    getCoverRecoveryBlocker(coverRecovery);
  const publicationBlocker =
    reviewBlocker ??
    getCoverPublicationBlocker({
      selectedFile: selectedCoverRef.current,
      existingStorageId: coverStorageId,
      removed: coverRemoved,
    });
  const coverBlocksReview = reviewBlocker?.startsWith("cover-") ?? false;
  const reviewDescriptionId = coverBlocksReview
    ? reviewBlocker === "cover-load-failed"
      ? "cover-readiness cover-readiness-error"
      : "cover-readiness"
    : "publication-readiness";
  const reviewInlineImages = Object.entries(resolvedImageUrls)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([storageId, url]) => ({ storageId, url }));

  function replaceInlineMedia(storageId: string) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,audio/*,video/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void (async () => {
        try {
          const nextStorageId = await uploadFile(file);
          const objectUrl = URL.createObjectURL(file);
          setResolvedImageUrls((current) => ({
            ...current,
            [nextStorageId]: objectUrl,
          }));
          const nextContent = mapDocumentMediaSource(
            watchedValues.content as BlockNoteDocument,
            storageId,
            nextStorageId,
          );
          form.setValue("content", nextContent, {
            shouldDirty: true,
            shouldTouch: true,
          });
          setInitialContent(nextContent);
          dispatchSession({ type: "clearFailedMedia", storageId });
          void Promise.resolve(
            claimSessionMedia({
              sessionId: activeSessionKeyRef.current ?? "new:new",
              storageId: nextStorageId as Id<"_storage">,
            }),
          ).catch(() => {});
          setRecoveryNonce((nonce) => nonce + 1);
        } catch {
          toast.error("Could not replace the media. Try again or remove it.");
        }
      })();
    };
    input.click();
  }

  function removeInlineMedia(storageId: string) {
    claimedMedia.current.delete(storageId as Id<"_storage">);
    pendingClaims.current.delete(storageId as Id<"_storage">);
    const nextContent = mapDocumentMediaSource(
      watchedValues.content as BlockNoteDocument,
      storageId,
      null,
    );
    form.setValue("content", nextContent, {
      shouldDirty: true,
      shouldTouch: true,
    });
    setInitialContent(nextContent);
    setResolvedImageUrls((current) => {
      const next = { ...current };
      delete next[storageId];
      return next;
    });
    dispatchSession({ type: "clearFailedMedia", storageId });
    void Promise.resolve(
      releaseSessionMedia({
        sessionId: activeSessionKeyRef.current ?? "new:new",
        storageIds: [storageId as Id<"_storage">],
      }),
    ).catch(() => {});
    setRecoveryNonce((nonce) => nonce + 1);
  }

  function enterReview() {
    if (isPending || sessionState.pendingTarget) return;
    if (reviewBlocker) {
      toast.error(REVIEW_BLOCKER_MESSAGES[reviewBlocker]);
      return;
    }
    void form.handleSubmit((values) => {
      const publishValues = publishPostSchema.safeParse(values);
      if (!publishValues.success) {
        const issue = publishValues.error.issues[0];
        const field = issue?.path[0];
        if (field === "title" || field === "content") {
          form.setError(field, { message: issue.message });
        } else if (issue) {
          toast.error(issue.message);
        }
        return;
      }
      const reviewedProposal: CanonicalProposal = {
        title: publishValues.data.title,
        body: JSON.stringify(publishValues.data.content),
        tags: [...publishValues.data.tags],
      };
      setReviewSnapshot(
        captureReviewedSnapshot(
          reviewedProposal,
          {
            selectedFile: selectedCoverRef.current,
            existingStorageId: coverStorageId,
            removed: coverRemoved,
          },
          {
            ...(coverImageUrl && { coverPreviewUrl: coverImageUrl }),
            inlineImages: reviewInlineImages,
            ...(editorMode.mode === "published-edit" &&
              hydratedPublishedPost && {
                // Preview the impending update, not the previous saved edit.
                // Freeze this estimate on entry; the server sets the actual
                // committed timestamp when Update succeeds. Mirror the
                // server's monotonic rule so the estimate never precedes the
                // saved publication or update timestamps.
                published: {
                  publishedAt: hydratedPublishedPost.publishedAt,
                  updatedAt:
                    Math.max(
                      Date.now(),
                      hydratedPublishedPost.updatedAt,
                      hydratedPublishedPost.publishedAt,
                    ) + 1,
                },
              }),
          },
        ),
      );
      dispatchSession({ type: "enterReview" });
    })();
  }

  function backToEditing() {
    if (isPending) return;
    setReviewSnapshot(null);
    dispatchSession({ type: "returnToEdit" });
  }

  function submitFromReview() {
    const snapshot = reviewSnapshot;
    if (!snapshot) return;
    const blocker = publicationBlocker;
    const block = getReviewSubmitBlock({
      isPending,
      hasPendingTarget: Boolean(sessionState.pendingTarget),
      blocker,
    });
    if (block) {
      if (blocker && blocker !== "cover-required") {
        toast.error(REVIEW_BLOCKER_MESSAGES[blocker]);
      }
      return;
    }
    onSubmit(buildSnapshotSubmission(snapshot), "publish");
  }

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <DocumentStudio
        mode={editorMode.mode}
        preview={reviewing}
        previewBackAction={
          reviewing ? (
            <Button
              ref={reviewBackRef}
              type="button"
              variant="outline"
              aria-label="Back to editing"
              className="min-h-11 w-22 gap-2 px-3 sm:w-auto sm:px-5"
              aria-disabled={isPending}
              onClick={backToEditing}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Back to editing</span>
              <span className="sm:hidden">Edit</span>
            </Button>
          ) : undefined
        }
        detailsHidden={reviewing}
        previewNotice={
          reviewing &&
          (publicationBlocker === "cover-required" ||
            publicationBlocker === "cover-invalid") ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p
                id="publication-cover-required"
                className="min-w-0 flex-1 type-supporting text-muted-foreground"
              >
                {publicationBlocker === "cover-invalid"
                  ? REVIEW_BLOCKER_MESSAGES[publicationBlocker]
                  : "Add a cover before publishing. You can keep reviewing without one."}
              </p>
              <Button
                type="button"
                variant="outline"
                className="density-target"
                onClick={() => {
                  if (isPending) return;
                  focusCoverOnEditRef.current = true;
                  backToEditing();
                }}
              >
                {publicationBlocker === "cover-invalid"
                  ? "Replace cover"
                  : "Add cover"}
              </Button>
            </div>
          ) : undefined
        }
        modeLabel={reviewing ? reviewModeLabel : undefined}
        notice={transitionNotice}
        heading={
          reviewing
            ? undefined
            : editorMode.mode === "published-edit"
              ? "Edit post"
              : "New post"
        }
        description={
          reviewing
            ? "One last look before your readers see it."
            : editorMode.mode === "published-edit"
              ? "Save a draft, or review changes before updating your post."
              : "Make it yours. Review it before publishing."
        }
        cover={
          <div
            hidden={reviewing}
            inert={reviewing ? true : undefined}
            aria-hidden={reviewing || undefined}
          >
            <CoverAuthoring
              cover={coverMedia}
              coverInputAriaLabel="Cover image"
              actionRef={coverActionRef}
              guidanceId="cover-readiness"
              coverRecovery={coverRecovery}
              coverNote={
                editorMode.mode === "published-edit"
                  ? "Uploads when you update"
                  : "Uploads when you save or publish"
              }
              onChooseCover={(file) =>
                (() => {
                  selectedCoverRef.current = file;
                  if (coverObjectUrlRef.current) {
                    URL.revokeObjectURL(coverObjectUrlRef.current);
                  }
                  const objectUrl = URL.createObjectURL(file);
                  coverObjectUrlRef.current = objectUrl;
                  setCoverImageUrl(objectUrl);
                  coverResolutionGeneration.current += 1;
                  clearCoverRetry();
                  setCoverRecovery(null);
                  dispatchSession({ type: "setCoverRemoved", removed: false });
                  form.setValue("image", file, {
                    shouldDirty: true,
                    shouldTouch: true,
                  });
                  dispatchSession({
                    type: "setMedia",
                    media: { ...sessionState.media, coverSelected: true },
                  });
                })()
              }
              onRemoveCover={() => {
                selectedCoverRef.current = undefined;
                if (coverObjectUrlRef.current) {
                  URL.revokeObjectURL(coverObjectUrlRef.current);
                  coverObjectUrlRef.current = undefined;
                }
                setCoverImageUrl(undefined);
                coverResolutionGeneration.current += 1;
                clearCoverRetry();
                setCoverRecovery(null);
                dispatchSession({ type: "setCoverRemoved", removed: true });
                form.setValue("image", undefined, {
                  shouldDirty: true,
                  shouldTouch: true,
                });
                setCoverStorageId(undefined);
              }}
            />
            {form.formState.errors.image && (
              <FieldError errors={[form.formState.errors.image]} />
            )}
          </div>
        }
        title={
          <div
            hidden={reviewing}
            inert={reviewing ? true : undefined}
            aria-hidden={reviewing || undefined}
          >
            <Controller
              name="title"
              control={form.control}
              render={({ field, fieldState }) => (
                <div className="space-y-2">
                  <textarea
                    id="post-title"
                    aria-label="Post title"
                    aria-invalid={fieldState.invalid}
                    className="w-full resize-none overflow-hidden border-b border-border bg-transparent py-2 text-4xl leading-tight font-semibold tracking-tight text-foreground outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground aria-invalid:text-destructive"
                    maxLength={100}
                    rows={1}
                    onKeyDown={(event) => {
                      // Enter during IME composition confirms the candidate
                      // list; only a real Enter moves focus to the body.
                      if (
                        event.key === "Enter" &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        // Moving focus is an enhancement. The dynamic import
                        // wrapper can hold a non-handle outside a real browser,
                        // so Enter must never throw.
                        bodyEditorRef.current?.focus?.();
                      }
                    }}
                    placeholder="Give your post a title"
                    {...field}
                    onChange={(event) =>
                      field.onChange(normalizeTitle(event.target.value))
                    }
                    ref={(element) => {
                      titleTextareaRef.current = element;
                      field.ref(element);
                      if (
                        element &&
                        !reviewing &&
                        !hasFocusedTitleRef.current
                      ) {
                        hasFocusedTitleRef.current = true;
                        element.focus({ preventScroll: true });
                      }
                    }}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </div>
              )}
            />
          </div>
        }
        body={
          <>
            <div
              hidden={reviewing}
              inert={reviewing ? true : undefined}
              aria-hidden={reviewing || undefined}
            >
              <Controller
                name="content"
                control={form.control}
                render={({ field, fieldState }) => (
                  <div data-invalid={fieldState.invalid}>
                    <span id="blog-content-label" className="sr-only">
                      Blog content
                    </span>
                    <PostBodyEditor
                      ref={bodyEditorRef}
                      historyResetKey={historyResetKey}
                      key={`${editorMode.mode}:${editorMode.id ?? "new"}:${recoveryNonce}`}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      invalid={fieldState.invalid}
                      isDirty={sessionState.dirty}
                      labelledBy="blog-content-label"
                      initialContent={initialContent}
                      resolvedImageUrls={resolvedImageUrls}
                      onPasteNotice={(message) => toast(message)}
                      onUploadActivityChange={trackUploadActivity}
                      onUploadSessionCreated={(
                        sessionId,
                        storageId,
                        objectUrl,
                      ) => {
                        inlineSessions.current.set(sessionId, storageId);
                        setResolvedImageUrls((current) => ({
                          ...current,
                          [storageId]: objectUrl,
                        }));
                        claimedMedia.current.add(storageId);
                        pendingClaims.current.add(storageId);
                        const sessionKey = activeSessionKey;
                        void Promise.resolve(
                          claimSessionMedia({
                            sessionId: sessionKey,
                            storageId,
                          }),
                        )
                          .then(() => {
                            if (activeSessionKeyRef.current === sessionKey)
                              pendingClaims.current.delete(storageId);
                          })
                          .catch(() => {
                            // Protection bookkeeping must not turn a usable image
                            // into failed content. Retry only for this live upload.
                            if (
                              activeSessionKeyRef.current !== sessionKey ||
                              abandonInFlight.current ||
                              inlineSessions.current.get(sessionId) !==
                                storageId ||
                              !claimedMedia.current.has(storageId)
                            )
                              return;
                            void claimSessionMedia({
                              sessionId: sessionKey,
                              storageId,
                            })
                              .then(() => {
                                if (activeSessionKeyRef.current === sessionKey)
                                  pendingClaims.current.delete(storageId);
                              })
                              .catch(() => undefined);
                          });
                      }}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </div>
                )}
              />
            </div>
            {reviewing && reviewSnapshot && (
              <ReviewSurface
                mode={editorMode.mode}
                proposal={{
                  title: reviewSnapshot.title,
                  body: reviewSnapshot.body,
                  tags: reviewSnapshot.tags,
                }}
                inlineImages={reviewSnapshot.inlineImages}
                coverUrl={reviewSnapshot.coverPreviewUrl}
                author={{
                  userId: currentUser.userId,
                  name: currentUser.displayName,
                  avatarUrl: currentUser.avatarUrl,
                }}
                published={reviewSnapshot.published}
                blockerMessage={
                  reviewBlocker
                    ? REVIEW_BLOCKER_MESSAGES[reviewBlocker]
                    : undefined
                }
              />
            )}
          </>
        }
        detailsSummary={detailsSummary}
        details={
          <FieldGroup className="gap-y-8">
            <Controller
              name="tags"
              control={form.control}
              render={({ field }) => (
                <PostTagSelector
                  value={field.value ?? []}
                  onChange={field.onChange}
                />
              )}
            />
            <section aria-labelledby="post-details-media-heading">
              <h3 id="post-details-media-heading" className="type-control">
                Inline media
              </h3>
              <p className="mt-1 type-supporting text-muted-foreground">
                Attached in the writing flow.
              </p>
              <div className="mt-4">
                <MediaAuthoring
                  inlineImages={inlineMedia}
                  onReplaceMedia={replaceInlineMedia}
                  onRemoveInline={removeInlineMedia}
                />
              </div>
            </section>
          </FieldGroup>
        }
        actions={
          reviewing ? (
            <>
              <Button
                type="button"
                className="min-h-11 w-22 px-3 aria-disabled:pointer-events-none aria-disabled:opacity-50 sm:w-auto sm:px-5"
                aria-label={
                  editorMode.mode === "published-edit"
                    ? isPending
                      ? "Updating post"
                      : "Update post"
                    : undefined
                }
                aria-disabled={isPending || Boolean(publicationBlocker)}
                aria-describedby={
                  publicationBlocker === "cover-required" ||
                  publicationBlocker === "cover-invalid"
                    ? "publication-cover-required"
                    : reviewDescriptionId
                }
                onClick={submitFromReview}
              >
                {isPending ? (
                  editorMode.mode === "published-edit" ? (
                    "Updating..."
                  ) : (
                    "Publishing..."
                  )
                ) : editorMode.mode === "published-edit" ? (
                  <>
                    <span className="hidden sm:inline">Update post</span>
                    <span className="sm:hidden">Update</span>
                  </>
                ) : (
                  "Publish"
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                ref={abandonButtonRef}
                type="button"
                variant="ghost"
                className="density-target"
                disabled={abandonBlocked}
                onClick={requestEditorAbandon}
              >
                {editorMode.mode === "published-edit"
                  ? "Cancel update"
                  : "Start fresh"}
              </Button>
              {capabilities.canSaveDraft && (
                <Button
                  type="button"
                  variant="outline"
                  className="density-target"
                  disabled={
                    isPending ||
                    Boolean(sessionState.pendingTarget) ||
                    sessionState.operation.status === "uncertain" ||
                    sessionState.baseline === null ||
                    (!watchedValues.image &&
                      !sessionState.coverRemoved &&
                      sessionState.media.failed.length === 0 &&
                      !hasUnsavedAuthoringWork(proposal, sessionState.baseline))
                  }
                  onClick={() => {
                    void form.handleSubmit((values) => {
                      void onSubmit(
                        toLiveSubmission(values, coverStorageId),
                        "draft",
                      );
                    })();
                  }}
                >
                  Save draft
                </Button>
              )}
              {capabilities.canPublish && (
                <Button
                  ref={reviewEntryRef}
                  type="button"
                  className="density-target aria-disabled:pointer-events-none"
                  aria-disabled={
                    isPending ||
                    Boolean(sessionState.pendingTarget) ||
                    Boolean(reviewBlocker)
                  }
                  aria-describedby={reviewDescriptionId}
                  onClick={enterReview}
                >
                  Review for publication
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              )}
              {capabilities.canUpdate && (
                <Button
                  ref={reviewEntryRef}
                  type="button"
                  className="density-target aria-disabled:pointer-events-none"
                  aria-disabled={
                    isPending ||
                    Boolean(sessionState.pendingTarget) ||
                    Boolean(reviewBlocker)
                  }
                  aria-describedby={reviewDescriptionId}
                  onClick={enterReview}
                >
                  Review Update
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </Button>
              )}
            </>
          )
        }
      />
      <p
        id="publication-readiness"
        role="status"
        aria-atomic="true"
        className={`px-4 pb-4 type-supporting text-muted-foreground ${reviewing ? "bg-background" : "bg-muted/50"}`}
      >
        {isPending
          ? "Saving your changes…"
          : reviewBlocker && !coverBlocksReview
            ? REVIEW_BLOCKER_MESSAGES[reviewBlocker]
            : ""}
      </p>
      <EditorAbandonDialog
        mode={
          editorMode.mode === "published-edit" ? "cancel-update" : "start-fresh"
        }
        open={abandonOpen}
        blocked={abandonBlocked}
        busy={abandonPending}
        error={abandonError}
        onCancel={() => {
          if (!abandonInFlight.current) setAbandonOpen(false);
        }}
        onConfirm={performEditorAbandon}
        onRestoreFocus={() => abandonButtonRef.current?.focus()}
      />
    </form>
  );
}

function UnavailableState({
  message,
  recoveryLabel,
  onRecover,
}: {
  message: string;
  recoveryLabel: string;
  onRecover: () => void;
}) {
  return (
    <div className="flex max-w-md flex-col items-center gap-4 text-center">
      <p className="type-body font-medium">{message}</p>
      <Button type="button" className="density-target" onClick={onRecover}>
        {recoveryLabel}
      </Button>
    </div>
  );
}

function TargetTransitionNotice({
  error,
  loading,
  onConfirm,
}: {
  error?: string;
  loading: boolean;
  onConfirm?: () => void;
}) {
  if (error) {
    return (
      <div className="rounded-md border border-border bg-card p-4 type-supporting text-destructive">
        {error}
      </div>
    );
  }
  if (loading) {
    return (
      <div
        className="rounded-md border bg-muted/30 p-4 type-supporting"
        role="status"
      >
        Loading the requested document…
      </div>
    );
  }
  if (!onConfirm) return null;
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4 type-supporting">
      <p>
        You have unsaved changes. Load the requested document and discard this
        session?
      </p>
      <Button
        type="button"
        variant="outline"
        className="density-target border-destructive text-destructive hover:text-destructive"
        onClick={onConfirm}
      >
        Load requested document
      </Button>
    </div>
  );
}
