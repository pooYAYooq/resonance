"use client";

import { getNodeById, type Block, type BlockNoteEditor } from "@blocknote/core";
import { SideMenuExtension, SuggestionMenu } from "@blocknote/core/extensions";
import {
  GenericPopover,
  SideMenu,
  getDefaultReactSlashMenuItems,
  useBlockNoteEditor,
  useExtension,
  useExtensionState,
  type FloatingUIOptions,
} from "@blocknote/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlockHandleMenu, type BlockHandleEditor } from "./BlockHandleMenu";

/**
 * BlockNote centers the side menu on a block's first line with a table ported
 * from its default heading scale (H1 39, H2 27, H3 18.5, others 0). The studio
 * flattens headings in `app/globals.css`, so those values leave the handle low
 * on H2-H3 and high on H4-H6. These offsets keep it centered on the editing
 * scale: 18px heading padding + (font-size x line-height - 30px menu) / 2.
 * Keep them in step with the heading rules in `app/globals.css`.
 */
const HEADING_SIDE_MENU_OFFSET: Record<number, number> = {
  2: 16, // 1.25rem x 1.3
  3: 15, // 1.125rem x 1.35
  4: 14, // 1rem x 1.4
  5: 14, // 0.9375rem x 1.45
  6: 13.5, // 0.875rem x 1.5
};

/**
 * BlockNote's own side-menu offset for blocks whose first line is taller than
 * the 30px menu. Copied from `SideMenuController` because this adapter anchors
 * the menu itself so the handle can follow a moved block without remounting the
 * open panel.
 */
function getBlockOffset(
  editor: {
    schema: {
      blockSpecs: Record<
        string,
        { implementation: { meta?: { fileBlockAccept?: unknown } } }
      >;
    };
  },
  block: { type: string; props: Record<string, unknown> },
) {
  if (block.type === "heading") {
    switch (block.props.level) {
      case 1:
        return 39;
      case 2:
        return 27;
      case 3:
        return 18.5;
      default:
        return 0;
    }
  }

  if (
    editor.schema.blockSpecs[block.type]?.implementation.meta
      ?.fileBlockAccept &&
    !block.props.url
  ) {
    return 12;
  }

  if (block.type === "file") {
    return 4;
  }

  if (block.type === "audio" || block.type === "table") {
    return 15;
  }

  return 0;
}

export function getMoveEligibility(
  editor: {
    getNextBlock: (blockId: string) => unknown;
    getParentBlock: (blockId: string) => unknown;
    getPrevBlock: (blockId: string) => unknown;
  },
  blockId: string,
) {
  const hasParent = Boolean(editor.getParentBlock(blockId));
  return {
    canMoveDown: Boolean(editor.getNextBlock(blockId)) || hasParent,
    canMoveUp: Boolean(editor.getPrevBlock(blockId)) || hasParent,
  };
}

export function AuthoringDragHandle({
  onBlockMoved,
  onInteractionChange,
  onChooseBlock,
}: {
  onBlockMoved?: (block: Block) => void;
  onInteractionChange?: (kind: "popover" | "drag", active: boolean) => void;
  onChooseBlock?: (action: () => void) => void;
}) {
  const editor = useBlockNoteEditor();
  const sideMenu = useExtension(SideMenuExtension, { editor });
  const block = useExtensionState(SideMenuExtension, {
    editor,
    selector: (state) => state?.block,
  });

  if (!block) return null;

  const moveEligibility =
    typeof editor.getPrevBlock === "function" &&
    typeof editor.getNextBlock === "function" &&
    typeof editor.getParentBlock === "function"
      ? getMoveEligibility(editor, block.id)
      : { canMoveDown: false, canMoveUp: false };

  return (
    <BlockHandleMenu
      editor={editor as unknown as BlockHandleEditor}
      block={block as unknown as Block}
      canMoveDown={moveEligibility.canMoveDown}
      canMoveUp={moveEligibility.canMoveUp}
      onBlockMoved={onBlockMoved}
      sideMenu={sideMenu}
      onInteractionChange={onInteractionChange}
      blockChoices={
        onChooseBlock ? getDefaultReactSlashMenuItems(editor) : undefined
      }
      onChooseBlock={onChooseBlock}
    />
  );
}

export function AuthoringSideMenu({
  onBlockMoved,
}: {
  onBlockMoved?: (block: Block) => void;
} = {}) {
  const editor = useBlockNoteEditor();
  const interaction = useRef({ popover: false, drag: false, press: false });
  const pointerInside = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sideMenu = useExtension(SideMenuExtension, { editor });
  const suggestionMenu = useExtension(SuggestionMenu, { editor });
  const block = useExtensionState(SideMenuExtension, {
    editor,
    selector: (state) => state?.block,
  });
  const addBlock = () => {
    const target = block && editor.getBlock(block.id);
    if (!target) return;
    const empty = Array.isArray(target.content) && target.content.length === 0;
    const next = empty
      ? target
      : editor.insertBlocks([{ type: "paragraph" }], target, "after")[0];
    if (!next) return;
    editor.setTextCursorPosition(next);
    suggestionMenu.openSuggestionMenu("/");
  };
  const syncMenu = useCallback(() => {
    if (!menuRef.current?.isConnected) return;
    if (
      pointerInside.current ||
      interaction.current.popover ||
      interaction.current.drag ||
      interaction.current.press ||
      menuRef.current?.contains(document.activeElement)
    )
      sideMenu.freezeMenu();
    else sideMenu.unfreezeMenu();
  }, [sideMenu]);

  useEffect(() => {
    return () => {
      // StrictMode runs this cleanup during its mount check even though the
      // menu was never frozen. Unfreezing then hides the menu that just
      // appeared, so React never commits a visible handle.
      if (sideMenu.menuFrozen && !editor._tiptapEditor?.isDestroyed)
        sideMenu.unfreezeMenu();
    };
  }, [editor, sideMenu]);

  useEffect(() => {
    const release = () => {
      if (!interaction.current.press) return;
      if (pressTimer.current) clearTimeout(pressTimer.current);
      pressTimer.current = setTimeout(() => {
        interaction.current.press = false;
        syncMenu();
      }, 200);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      if (pressTimer.current) clearTimeout(pressTimer.current);
    };
  }, [syncMenu]);

  return (
    <div
      ref={menuRef}
      onPointerDownCapture={() => {
        if (pressTimer.current) clearTimeout(pressTimer.current);
        interaction.current.press = true;
        syncMenu();
      }}
      onPointerEnter={() => {
        pointerInside.current = true;
        syncMenu();
      }}
      onPointerLeave={() => {
        pointerInside.current = false;
        // Touch pointerleave can precede the click that opens the popover.
        setTimeout(syncMenu, 0);
      }}
      onFocus={() => syncMenu()}
      onBlur={() => {
        setTimeout(syncMenu, 0);
      }}
    >
      <SideMenu>
        {block && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Add block"
            className="authoring-add-button"
            onClick={addBlock}
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
        )}
        <AuthoringDragHandle
          onBlockMoved={onBlockMoved}
          onChooseBlock={(action) => {
            const target = block && editor.getBlock(block.id);
            if (!target) return;
            const empty =
              Array.isArray(target.content) && target.content.length === 0;
            const next = empty
              ? target
              : editor.insertBlocks(
                  [{ type: "paragraph" }],
                  target,
                  "after",
                )[0];
            if (!next) return;
            editor.setTextCursorPosition(next);
            action();
            editor.focus();
          }}
          onInteractionChange={(kind, active) => {
            interaction.current[kind] = active;
            if (active) syncMenu();
            else setTimeout(syncMenu, 0);
          }}
        />
      </SideMenu>
    </div>
  );
}

/**
 * Resolves a block's current DOM element. BlockNote's `BlockPopover` caches
 * its reference per block id, but moving a block keeps its id and replaces its
 * DOM node. Re-resolving after a move keeps the open menu anchored to the same
 * block instead of the old position.
 */
function useBlockReference(
  editor: BlockNoteEditor,
  blockId: string | undefined,
  revision: number,
) {
  return useMemo(() => {
    // The revision is read so a move re-resolves the block's current node even
    // though its id has not changed.
    void revision;
    if (!blockId) return undefined;
    return editor.transact((tr) => {
      const nodePosInfo = getNodeById(blockId, tr.doc);
      if (!nodePosInfo) return undefined;
      const { node } = editor.prosemirrorView.domAtPos(
        nodePosInfo.posBeforeNode + 1,
      );
      if (!(node instanceof Element)) return undefined;
      return { element: node };
    });
  }, [editor, blockId, revision]);
}

/**
 * Renders the authoring side menu, keeps it anchored to the currently handled
 * block after menu-driven moves, and corrects its vertical offset for the
 * studio's flattened heading scale. Every other block keeps BlockNote's
 * defaults.
 */
export function AuthoringSideMenuController() {
  const editor = useBlockNoteEditor();
  const sideMenu = useExtension(SideMenuExtension, { editor });
  const state = useExtensionState(SideMenuExtension, {
    editor,
    selector: (current) =>
      current ? { show: current.show, block: current.block } : undefined,
  });
  const block = state?.block;
  const [anchorRevision, setAnchorRevision] = useState(0);
  const reference = useBlockReference(
    editor,
    state?.show ? block?.id : undefined,
    anchorRevision,
  );
  const notifyBlockMoved = useCallback(() => {
    setAnchorRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    const element = editor.domElement;
    if (!element) return;
    const revealOnTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !(event.target instanceof Element))
        return;
      event.target.dispatchEvent(
        new MouseEvent("mousemove", {
          bubbles: true,
          clientX: event.clientX,
          clientY: event.clientY,
        }),
      );
    };
    element.addEventListener("pointerup", revealOnTouch);
    return () => element.removeEventListener("pointerup", revealOnTouch);
  }, [editor]);

  const headingOffset =
    block?.type === "heading"
      ? (HEADING_SIDE_MENU_OFFSET[Number(block.props.level)] ?? 0)
      : 0;
  const menuOffset =
    (block ? getBlockOffset(editor, block) : 0) + headingOffset;

  const floatingUIOptions: FloatingUIOptions = useMemo(
    () => ({
      useFloatingOptions: {
        open: Boolean(state?.show),
        placement: "left-start",
        middleware: [
          {
            name: "studioSideMenuOffset",
            fn: (floatingState: { x: number; y: number }) => ({
              x: floatingState.x,
              y: floatingState.y + menuOffset,
            }),
          },
        ],
        whileElementsMounted: () => {
          const hide = () => sideMenu.hideMenuIfNotFrozen();
          window.addEventListener("scroll", hide, true);
          window.addEventListener("resize", hide);
          return () => {
            window.removeEventListener("scroll", hide, true);
            window.removeEventListener("resize", hide);
          };
        },
      },
      useDismissProps: { enabled: false },
      focusManagerProps: { disabled: true },
      elementProps: { style: { zIndex: 20 } },
    }),
    [menuOffset, sideMenu, state?.show],
  );

  return (
    <GenericPopover reference={reference} {...floatingUIOptions}>
      {state?.show && block?.id && (
        <AuthoringSideMenu onBlockMoved={notifyBlockMoved} />
      )}
    </GenericPopover>
  );
}
