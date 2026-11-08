"use client";

import type { Block } from "@blocknote/core";
import { SideMenuExtension, SuggestionMenu } from "@blocknote/core/extensions";
import {
  SideMenu,
  SideMenuController,
  getDefaultReactSlashMenuItems,
  useBlockNoteEditor,
  useExtension,
  useExtensionState,
} from "@blocknote/react";
import { useCallback, useEffect, useRef } from "react";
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
  onInteractionChange,
  onChooseBlock,
}: {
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
      sideMenu={sideMenu}
      onInteractionChange={onInteractionChange}
      blockChoices={
        onChooseBlock ? getDefaultReactSlashMenuItems(editor) : undefined
      }
      onChooseBlock={onChooseBlock}
    />
  );
}

export function AuthoringSideMenu() {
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
      sideMenu.unfreezeMenu();
    };
  }, [sideMenu]);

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
 * Renders the authoring side menu and corrects its vertical offset for the
 * studio's flattened heading scale. Every other block keeps BlockNote's
 * defaults.
 */
export function AuthoringSideMenuController() {
  const editor = useBlockNoteEditor();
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
  const block = useExtensionState(SideMenuExtension, {
    editor,
    selector: (state) => state?.block,
  });
  const headingOffset =
    block?.type === "heading"
      ? (HEADING_SIDE_MENU_OFFSET[Number(block.props.level)] ?? 0)
      : undefined;

  return (
    <SideMenuController
      sideMenu={AuthoringSideMenu}
      floatingUIOptions={
        headingOffset === undefined
          ? undefined
          : {
              useFloatingOptions: {
                middleware: [
                  {
                    name: "studioHeadingOffset",
                    fn: (state) => ({
                      x: state.x,
                      y: state.y + headingOffset,
                    }),
                  },
                ],
              },
            }
      }
    />
  );
}
