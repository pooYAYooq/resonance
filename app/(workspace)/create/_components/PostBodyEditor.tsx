"use client";

import "@blocknote/shadcn/style.css";

import {
  BlockNoteSchema,
  createCodeBlockSpec,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultStyleSpecs,
} from "@blocknote/core";
import { HistoryExtension } from "@blocknote/core/extensions";
import {
  blockTypeSelectItems,
  FormattingToolbar,
  FormattingToolbarController,
  getFormattingToolbarItems,
  useBlockNoteEditor,
  useCreateBlockNote,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import { Redo2, Undo2 } from "lucide-react";
import { useTheme } from "next-themes";
import {
  forwardRef,
  type CSSProperties,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  blockNoteSupportedLanguages,
  normalizeCodeLanguage,
} from "@/lib/code-languages";
import { normalizeBlockNoteDocument } from "@/lib/blocknote-contract";
import {
  DEFAULT_HEADING_LEVEL,
  HEADING_LEVELS,
  normalizeHeadingLevel,
  normalizeHeadingLevels,
} from "@/lib/heading";
import type {
  BlockNoteDocument,
  PostBlock,
  PostInlineContent,
} from "@/lib/post-content";
import { validatePostCapacity } from "@/lib/post-capacity";
import {
  collectPendingMediaIds,
  sanitizePastedBlocks,
  type PastedBlock,
} from "@/lib/paste-sanitize";
import { isSafeAuthorLink } from "@/lib/safe-link";
import { createEditorCodeHighlighter } from "@/lib/shiki/highlight-code";
import { useBlockNoteFileUpload } from "@/lib/use-inline-image-upload";
import { AuthoringSideMenuController } from "./AuthoringSideMenu";

/**
 * The authoring schema intentionally begins with every installed BlockNote
 * default except standalone files. Headings reserve H1 for the page title;
 * code blocks use the canonical language selector and live Shiki decorations.
 */
const defaultBlockSpecsWithoutFile = Object.fromEntries(
  Object.entries(defaultBlockSpecs).filter(([name]) => name !== "file"),
) as Omit<typeof defaultBlockSpecs, "file">;

export const editorSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecsWithoutFile,
    heading: createHeadingBlockSpec({
      // BlockNote defaults to H1, which is reserved for the page title.
      defaultLevel: DEFAULT_HEADING_LEVEL,
      levels: HEADING_LEVELS,
      allowToggleHeadings: false,
    }),
    codeBlock: createCodeBlockSpec({
      defaultLanguage: "text",
      supportedLanguages: blockNoteSupportedLanguages,
      createHighlighter: createEditorCodeHighlighter,
    }),
  },
  styleSpecs: defaultStyleSpecs,
});

export { isSafeAuthorLink } from "@/lib/safe-link";

export function BodyFormattingToolbar() {
  const editor = useBlockNoteEditor();
  // The native selector checks prop types, but not allowed level values. Its
  // default heading entries also carry a toggle prop our schema excludes.
  const items = blockTypeSelectItems(editor.dictionary).flatMap((item) => {
    if (item.type !== "heading") return [item];
    const level = item.props?.level;
    if (
      item.props?.isToggleable ||
      !HEADING_LEVELS.some((allowed) => allowed === level)
    )
      return [];
    return [{ ...item, props: { level: level as number } }];
  });
  const controls = getFormattingToolbarItems(items);
  const styleKeys = new Set([
    "boldStyleButton",
    "italicStyleButton",
    "underlineStyleButton",
    "strikeStyleButton",
  ]);
  const alignmentKeys = new Set([
    "textAlignLeftButton",
    "textAlignCenterButton",
    "textAlignRightButton",
  ]);
  const actionKeys = new Set([
    "colorStyleButton",
    "nestBlockButton",
    "unnestBlockButton",
    "createLinkButton",
    "addCommentButton",
    "addTiptapCommentButton",
  ]);
  const groups = [
    {
      label: "Block type and file actions",
      controls: controls.filter(
        (control) =>
          !styleKeys.has(String(control.key)) &&
          !alignmentKeys.has(String(control.key)) &&
          !actionKeys.has(String(control.key)),
      ),
    },
    {
      label: "Text styles",
      controls: controls.filter((control) =>
        styleKeys.has(String(control.key)),
      ),
    },
    {
      label: "Alignment",
      controls: controls.filter((control) =>
        alignmentKeys.has(String(control.key)),
      ),
    },
    {
      label: "More formatting",
      controls: controls.filter((control) =>
        actionKeys.has(String(control.key)),
      ),
    },
  ];

  return (
    <FormattingToolbar blockTypeSelectItems={items}>
      {groups.map((group) => (
        <div
          key={group.label}
          role="group"
          aria-label={group.label}
          data-density-toolbar-group
          className="flex flex-wrap items-center gap-1"
        >
          {group.controls}
        </div>
      ))}
    </FormattingToolbar>
  );
}

/**
 * Persistent visible history controls. BlockNote's default toolbar exposes no
 * undo/redo buttons, so Resonance renders icon buttons driven by the native
 * history extension. Keyboard undo/redo remains untouched.
 */
export function HistoryControls({ resetKey = 0 }: { resetKey?: number }) {
  const editor = useBlockNoteEditor(editorSchema);
  const [, refreshHistory] = useState(0);
  const previousResetKey = useRef(resetKey);
  useEffect(() => {
    if (previousResetKey.current === resetKey) return;
    previousResetKey.current = resetKey;
    // Drop only native history, not the editor or its live uploaded-image URLs.
    editor.unregisterExtension(HistoryExtension);
    editor.registerExtension(HistoryExtension());
    let active = true;
    // Extension reconfiguration does not emit a document-change event.
    queueMicrotask(() => {
      if (active) refreshHistory((value) => value + 1);
    });
    return () => {
      active = false;
    };
  }, [editor, resetKey]);
  const history = editor.getExtension(HistoryExtension);
  const canUndo = history ? editor.canExec(history.undoCommand) : false;
  const canRedo = history ? editor.canExec(history.redoCommand) : false;

  useEffect(
    () => editor.onChange(() => refreshHistory((value) => value + 1)),
    [editor],
  );

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="mt-4 mb-2 flex items-center justify-center gap-4"
        role="toolbar"
        aria-label="Editor history"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="density-target w-12"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={() => {
                  editor.undo();
                  refreshHistory((value) => value + 1);
                  editor.focus();
                }}
              >
                <Undo2 />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            Undo
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="density-target w-12"
                aria-label="Redo"
                disabled={!canRedo}
                onClick={() => {
                  editor.redo();
                  refreshHistory((value) => value + 1);
                  editor.focus();
                }}
              >
                <Redo2 />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            Redo
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}

export function getEditorPasteOptions() {
  return {
    prioritizeMarkdownOverHTML: false,
    plainTextAsMarkdown: true,
  };
}

export type EditorBlock = {
  type: string;
  props: Record<string, unknown>;
  content: unknown;
  children: EditorBlock[];
};

function findPastedBlock(
  blocks: PastedBlock[],
  id: string,
): PastedBlock | null {
  for (const block of blocks) {
    if (block.id === id) return block;
    const child = findPastedBlock(block.children ?? [], id);
    if (child) return child;
  }
  return null;
}

function normalizeCodeContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        return "";
      }
      const text = (item as { text?: unknown }).text;
      return typeof text === "string" ? text : "";
    })
    .join("");
}

function normalizeInlineContent(value: unknown): PostInlineContent[] | string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): PostInlineContent[] => {
    if (typeof item === "string") return [{ type: "text", text: item }];
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return [];
    }

    const inline = item as Record<string, unknown>;
    if (inline.type === "link") {
      const content = normalizeInlineContent(inline.content);
      if (
        typeof inline.href === "string" &&
        isSafeAuthorLink(inline.href) &&
        Array.isArray(content)
      ) {
        return [{ type: "link", href: inline.href, content }];
      }
      return Array.isArray(content) ? content : [];
    }
    if (inline.type !== "text" || typeof inline.text !== "string") return [];

    return [
      {
        type: "text",
        text: inline.text,
        ...(typeof inline.styles === "object" &&
          inline.styles !== null && {
            styles: inline.styles as PostInlineContent["styles"],
          }),
      },
    ];
  });
}

type ContractBlockInput = {
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: ContractBlockInput[];
};

/**
 * Editor blocks carry live identity (`id`) plus always-present empty props or
 * children. The canonical contract rejects unknown keys, so project only the
 * contract fields before normalizing. Identity is the editor's concern, not
 * persistence.
 */
function toContractBlock(block: EditorBlock): ContractBlockInput {
  return {
    type: block.type,
    ...(block.props &&
      Object.keys(block.props).length > 0 && { props: block.props }),
    ...(block.content !== undefined && {
      content:
        block.type === "codeBlock"
          ? normalizeCodeContent(block.content)
          : block.content,
    }),
    ...(block.children?.length && {
      children: block.children.map(toContractBlock),
    }),
  };
}

/**
 * Projects one live editor block into the canonical contract. The finite
 * contract is the primary path; the fallback below exists only for
 * unsupported input and must never silently discard data for an enabled
 * block.
 */
export function normalizeBlock(block: EditorBlock): PostBlock {
  const canonical = normalizeBlockNoteDocument({
    format: "blocknote@1",
    blocks: [toContractBlock(block)],
  });
  if (canonical) return canonical.blocks[0] as PostBlock;

  const props = { ...block.props };
  if (block.type === "heading")
    props.level = normalizeHeadingLevel(props.level);
  if (block.type === "codeBlock") {
    props.language = normalizeCodeLanguage(props.language);
  }

  const normalized: PostBlock = {
    type: block.type,
    ...(Object.keys(props).length > 0 && { props }),
    content:
      block.type === "codeBlock"
        ? normalizeCodeContent(block.content)
        : normalizeInlineContent(block.content),
  };

  if (block.children?.length) {
    normalized.children = block.children.map(normalizeBlock);
  }
  return normalized;
}

/**
 * Single serialization seam between the live BlockNote document and the
 * canonical `blocknote@1` envelope persisted by the server.
 */
export function serializeEditorDocument(
  blocks: EditorBlock[],
): BlockNoteDocument {
  return {
    format: "blocknote@1",
    blocks: blocks.map((block) => normalizeBlock(block)),
  };
}

export type PostBodyEditorProps = {
  historyResetKey?: number;
  onChange: (value: BlockNoteDocument) => void;
  onBlur: () => void;
  invalid?: boolean;
  isDirty?: boolean;
  labelledBy?: string;
  initialContent?: BlockNoteDocument;
  resolvedImageUrls?: Record<string, string | null>;
  onUploadActivityChange?: (delta: 1 | -1) => void;
  onUploadSessionCreated?: (
    sessionId: Id<"pendingUploads">,
    storageId: Id<"_storage">,
    objectUrl: string,
  ) => void;
  onPasteNotice?: (message: string) => void;
};

export type PostBodyEditorHandle = { focus: () => void };

export function getInitialEditorContent(initialContent?: BlockNoteDocument) {
  const toEditorBlock = (block: PostBlock): PostBlock => {
    const props = { ...block.props };
    const source = props.source;
    if (
      typeof source === "object" &&
      source !== null &&
      !Array.isArray(source) &&
      (source as { kind?: unknown }).kind === "storage" &&
      typeof (source as { id?: unknown }).id === "string"
    ) {
      props.url = (source as { id: string }).id;
      delete props.source;
    }
    if (
      typeof source === "object" &&
      source !== null &&
      !Array.isArray(source) &&
      (source as { kind?: unknown }).kind === "url" &&
      typeof (source as { url?: unknown }).url === "string"
    ) {
      props.url = (source as { url: string }).url;
      delete props.source;
    }
    return {
      ...block,
      ...(Object.keys(props).length > 0 && { props }),
      ...(block.children && { children: block.children.map(toEditorBlock) }),
    };
  };

  return initialContent?.blocks.length
    ? normalizeHeadingLevels(initialContent.blocks).map(toEditorBlock)
    : undefined;
}

const PostBodyEditor = forwardRef<PostBodyEditorHandle, PostBodyEditorProps>(
  function PostBodyEditor(
    {
      onChange,
      onBlur,
      invalid = false,
      isDirty = false,
      labelledBy,
      initialContent,
      historyResetKey = 0,
      resolvedImageUrls = {},
      onUploadSessionCreated,
      onUploadActivityChange,
      onPasteNotice,
    },
    ref,
  ) {
    const { resolvedTheme } = useTheme();
    const editorTheme = resolvedTheme === "dark" ? "dark" : "light";
    // The editor captures `pasteHandler` once, so the notice callback must be
    // read through a ref to stay current across renders.
    const onPasteNoticeRef = useRef(onPasteNotice);
    useEffect(() => {
      onPasteNoticeRef.current = onPasteNotice;
    }, [onPasteNotice]);
    // Media blocks with an upload in flight keep an empty source until the
    // upload resolves, so paste repair must not treat them as foreign content.
    const uploadingMediaIdsRef = useRef(new Set<string>());
    const { uploadFile, resolveFileUrl } = useBlockNoteFileUpload({
      resolvedImageUrls,
      onUploadSessionCreated,
      onUploadActivityChange,
    });
    const editor = useCreateBlockNote({
      schema: editorSchema,
      initialContent: getInitialEditorContent(initialContent) as never,
      links: { isValidLink: isSafeAuthorLink },
      pasteHandler: ({ editor, defaultPasteHandler }) => {
        const pendingMediaIdsBeforePaste = collectPendingMediaIds(
          editor.document as unknown as PastedBlock[],
        );
        const handled = defaultPasteHandler(getEditorPasteOptions());
        if (handled) {
          // Native paste dispatches directly through ProseMirror. Repair it
          // after it finishes in two parts: attribute-only fixes stay out of
          // history so one undo removes the whole paste (the heading-repair
          // pattern), while dropped media is recorded so it groups with the
          // paste event and redo restores the repaired document.
          const pendingMediaIds = new Set([
            ...pendingMediaIdsBeforePaste,
            ...uploadingMediaIdsRef.current,
          ]);
          const sanitizedPaste = sanitizePastedBlocks(
            editor.document as unknown as PastedBlock[],
            { pendingMediaIds },
          );
          editor.transact((transaction) => {
            for (const blockId of sanitizedPaste.changedBlockIds) {
              const current = editor.getBlock(blockId);
              const sanitized = findPastedBlock(sanitizedPaste.blocks, blockId);
              if (!current || !sanitized) continue;
              transaction.setMeta("addToHistory", false);
              editor.updateBlock(current, {
                ...(sanitized.props && { props: sanitized.props }),
                ...(sanitized.content !== undefined && {
                  content: sanitized.content,
                }),
              } as never);
            }
            normalizeHeadingLevels(editor.document, (block, level) => {
              transaction.setMeta("addToHistory", false);
              editor.updateBlock(block, { props: { level } });
            });
          });
          if (sanitizedPaste.droppedMediaIds.length) {
            editor.transact(() => {
              editor.removeBlocks(sanitizedPaste.droppedMediaIds);
            });
          }
          if (sanitizedPaste.droppedMediaCount) {
            const media =
              sanitizedPaste.droppedMediaCount === 1
                ? "a media item"
                : `${sanitizedPaste.droppedMediaCount} media items`;
            const sources =
              sanitizedPaste.droppedMediaCount === 1
                ? "its source is"
                : "their sources are";
            onPasteNoticeRef.current?.(
              `Removed ${media} from the pasted content because ${sources} not supported.`,
            );
          }
          const capacity = validatePostCapacity(
            serializeEditorDocument(
              editor.document as unknown as EditorBlock[],
            ),
          );
          if (!capacity.ok) onPasteNoticeRef.current?.(capacity.error.message);
        }
        return handled;
      },
      uploadFile,
      resolveFileUrl,
    });
    const appliedInitialContentKey = useRef<string | undefined>(undefined);

    useImperativeHandle(ref, () => ({ focus: () => editor.focus() }), [editor]);

    useEffect(() => {
      const stopUploadStart = editor.onUploadStart((blockId) => {
        if (blockId) uploadingMediaIdsRef.current.add(blockId);
      });
      const stopUploadEnd = editor.onUploadEnd((blockId) => {
        if (blockId) uploadingMediaIdsRef.current.delete(blockId);
      });
      return () => {
        stopUploadStart();
        stopUploadEnd();
      };
    }, [editor]);

    useEffect(() => {
      if (!initialContent) return;
      const hydrationKey = JSON.stringify(initialContent);
      if (appliedInitialContentKey.current === hydrationKey) return;
      if (isDirty) {
        appliedInitialContentKey.current = hydrationKey;
        return;
      }
      // Replacing blocks reassigns ids. Skip when the editor already matches
      // the incoming document so open side menus never hold stale ids.
      const currentKey = JSON.stringify(
        serializeEditorDocument(editor.document as unknown as EditorBlock[]),
      );
      if (currentKey === hydrationKey) {
        appliedInitialContentKey.current = hydrationKey;
        return;
      }
      editor.transact((transaction) => {
        transaction.setMeta("addToHistory", false);
        editor.replaceBlocks(
          editor.document,
          (getInitialEditorContent(initialContent) ?? []) as never,
        );
      });
      appliedInitialContentKey.current = hydrationKey;
    }, [editor, initialContent, isDirty]);

    return (
      <div
        className="min-h-80"
        aria-invalid={invalid}
        aria-labelledby={labelledBy}
      >
        <BlockNoteView
          editor={editor}
          theme={editorTheme}
          formattingToolbar={false}
          sideMenu={false}
          style={{ colorScheme: editorTheme } as CSSProperties}
          aria-invalid={invalid}
          aria-labelledby={labelledBy}
          onChange={() =>
            onChange(
              serializeEditorDocument(
                editor.document as unknown as EditorBlock[],
              ),
            )
          }
          onBlur={onBlur}
        >
          <HistoryControls resetKey={historyResetKey} />
          <FormattingToolbarController
            formattingToolbar={BodyFormattingToolbar}
          />
          <AuthoringSideMenuController />
        </BlockNoteView>
      </div>
    );
  },
);

export default PostBodyEditor;
