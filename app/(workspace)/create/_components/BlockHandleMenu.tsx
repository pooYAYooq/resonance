"use client";

import type { Block } from "@blocknote/core";
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { BLOCKNOTE_COLOR_TOKENS } from "@/lib/blocknote-contract";
import { cn } from "@/lib/utils";

type BlockNoteColorToken = (typeof BLOCKNOTE_COLOR_TOKENS)[number];

export type BlockHandleSideMenu = {
  blockDragStart: (
    event: { dataTransfer: DataTransfer | null; clientY: number },
    block: Block,
  ) => void;
  blockDragEnd: () => void;
  freezeMenu: () => void;
  unfreezeMenu: () => void;
};

/**
 * Structural slice of the editor the handle menu needs. Typing the prop this
 * way keeps `BlockHandleMenu` renderable from a `"use client"` entry file
 * without exposing the non-serializable `BlockNoteEditor` class in its props.
 */
export type BlockHandleEditor = {
  focus?: () => void;
  getBlock: (blockId: string) => Block | undefined;
  getSelection: () => { blocks?: Block[] } | undefined;
  moveBlocksDown: (block?: Block) => void;
  moveBlocksUp: (block?: Block) => void;
  removeBlocks: (blocks: Block[]) => void;
  setTextCursorPosition: (block: Block, placement?: "start" | "end") => void;
  updateBlock: (
    block: Block,
    update: { props: Record<string, unknown> },
  ) => void;
};

export type BlockHandleMenuProps = {
  editor: BlockHandleEditor;
  block: Block;
  sideMenu: BlockHandleSideMenu;
  canMoveDown?: boolean;
  canMoveUp?: boolean;
  onBlockMoved?: (block: Block) => void;
  onInteractionChange?: (kind: "popover" | "drag", active: boolean) => void;
  blockChoices?: {
    title: string;
    icon?: React.ReactNode;
    subtext?: string;
    onItemClick: () => void;
  }[];
  onChooseBlock?: (action: () => void) => void;
};

/**
 * The block handle menu. BlockNote's shadcn side menu wraps a draggable handle
 * in a Base UI menu trigger that opens on mousedown, so pressing to drag opens
 * the menu instead of starting a drag. This adapter keeps the same drag and
 * menu behavior but opens the menu on click through a Radix popover.
 *
 * Kept out of the `"use client"` entry file so Next's client-boundary check
 * does not flag the non-serializable `editor` prop on an exported component.
 */
export function BlockHandleMenu({
  editor,
  block,
  sideMenu,
  canMoveDown = true,
  canMoveUp = true,
  onBlockMoved,
  onInteractionChange,
  blockChoices,
  onChooseBlock,
}: BlockHandleMenuProps) {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [, setMoveRevision] = useState(0);
  const blockProps = block.props as Record<string, unknown>;
  const supportsBackground = "backgroundColor" in blockProps;
  const supportsTextColor = "textColor" in blockProps;
  const currentBackground = blockProps.backgroundColor;
  const currentTextColor = blockProps.textColor;

  // Swatches read the same `--bn-colors-highlights-*` variables the reader and
  // editor use (defined globally in `app/globals.css`), so the preview always
  // matches the applied color in both themes. `default` is the theme's own text
  // color (black in light, white in dark), or no fill for backgrounds.
  const swatchColor = (
    token: BlockNoteColorToken,
    kind: "text" | "background",
  ) => {
    if (token === "default") {
      return kind === "text" ? "var(--foreground)" : "transparent";
    }
    return `var(--bn-colors-highlights-${token}-${kind})`;
  };

  // Radix only calls `onOpenChange` for its own open/close triggers, not when
  // we set the controlled `open` state directly. Closing after an action must
  // therefore unfreeze the side menu itself, or the handle stays stuck open.
  const closeMenu = () => {
    setOpen(false);
    setChoosing(false);
    if (!onInteractionChange) sideMenu.unfreezeMenu();
  };

  // The captured block is a snapshot. The page can replace the document
  // underneath it (hydration), which reassigns block ids, so resolve the live
  // block by id at action time and fall back to the current selection.
  const resolveTarget = () => {
    const direct = editor.getBlock(block.id);
    if (direct) return direct;
    const selected = editor.getSelection()?.blocks;
    return selected?.length === 1 ? selected[0] : undefined;
  };

  const removeBlock = () => {
    const target = resolveTarget();
    if (!target) {
      closeMenu();
      return;
    }
    const selectedBlocks = editor.getSelection()?.blocks;
    const blocksToRemove =
      selectedBlocks &&
      selectedBlocks.some((candidate) => candidate.id === target.id)
        ? selectedBlocks
        : [target];
    editor.removeBlocks(blocksToRemove);
    closeMenu();
  };

  const applyProps = (props: Record<string, unknown>) => {
    const target = resolveTarget();
    if (target) editor.updateBlock(target, { props });
    closeMenu();
  };

  const moveBlock = (direction: "up" | "down") => {
    const target = resolveTarget();
    if (!target) {
      closeMenu();
      return;
    }

    // Keep a selection that includes this handle's block so a selected range
    // moves together. Otherwise move only the block the handle belongs to.
    // The panel stays open so Move can be pressed repeatedly.
    const selectedBlocks = editor.getSelection()?.blocks;
    if (!selectedBlocks?.some((selected) => selected.id === target.id)) {
      editor.setTextCursorPosition(target);
    }
    if (direction === "up") editor.moveBlocksUp();
    else editor.moveBlocksDown();

    const moved = editor.getBlock(target.id) ?? target;
    onBlockMoved?.(moved);
    setMoveRevision((revision) => revision + 1);
  };

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setChoosing(false);
        if (nextOpen) onInteractionChange?.("popover", true);
        if (!onInteractionChange) {
          if (nextOpen) sideMenu.freezeMenu();
          else sideMenu.unfreezeMenu();
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Open block menu"
          title="Open block menu"
          draggable
          onDragStart={(event) => {
            onInteractionChange?.("drag", true);
            sideMenu.blockDragStart(event, block);
          }}
          onDragEnd={() => {
            sideMenu.blockDragEnd();
            onInteractionChange?.("drag", false);
          }}
        >
          <GripVertical className="size-4" data-test="authoringDragHandle" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="start"
        onCloseAutoFocus={(event) => {
          // Returning focus to the handle keeps the side menu frozen on that
          // block. Put focus back in the document instead, then let the side
          // menu hide normally.
          event.preventDefault();
          onInteractionChange?.("popover", false);
          editor.focus?.();
        }}
        className="density-editor-swatch-popover max-h-[var(--radix-popover-content-available-height)] w-60 max-w-[calc(100vw-2rem)] overflow-y-auto p-3"
      >
        <div aria-label="Block menu" className="flex flex-col gap-2.5">
          {choosing ? (
            <div className="flex max-h-[min(60vh,24rem)] flex-col overflow-y-auto">
              <Button
                type="button"
                variant="ghost"
                className="density-target justify-start"
                onClick={() => setChoosing(false)}
              >
                ← Back
              </Button>
              <div className="px-2 py-2 font-medium">Choose a block</div>
              {blockChoices?.map((item) => (
                <Button
                  key={item.title}
                  type="button"
                  variant="ghost"
                  className="density-target h-auto justify-start gap-3 whitespace-normal"
                  onClick={() => {
                    closeMenu();
                    setChoosing(false);
                    setTimeout(() => onChooseBlock?.(item.onItemClick), 0);
                  }}
                >
                  {item.icon}
                  <span className="text-left">{item.title}</span>
                </Button>
              ))}
            </div>
          ) : (
            <>
              <div className="authoring-menu-add px-2 py-2 font-medium">
                Block actions
              </div>
              {onChooseBlock && (
                <Button
                  type="button"
                  variant="ghost"
                  className="authoring-menu-add density-target w-full justify-start"
                  onClick={() => {
                    setChoosing(true);
                  }}
                >
                  Add block
                </Button>
              )}
              <div
                role="group"
                aria-label="Move block"
                className="flex flex-col gap-1"
              >
                <Button
                  type="button"
                  variant="ghost"
                  className="density-target w-full justify-start gap-2 font-normal"
                  disabled={!canMoveUp}
                  onClick={() => moveBlock("up")}
                >
                  <ArrowUp className="size-3" />
                  Move up
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="density-target w-full justify-start gap-2 font-normal"
                  disabled={!canMoveDown}
                  onClick={() => moveBlock("down")}
                >
                  <ArrowDown className="size-3" />
                  Move down
                </Button>
              </div>
              <Separator />
              {supportsBackground && (
                <div className="flex flex-col gap-1.5">
                  <div className="px-0.5 type-supporting font-medium text-muted-foreground">
                    Background
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {BLOCKNOTE_COLOR_TOKENS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Background ${color}`}
                        aria-pressed={currentBackground === color}
                        className="density-icon-standard group grid place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        onClick={() => applyProps({ backgroundColor: color })}
                      >
                        <span
                          className={cn(
                            "size-5 rounded-full border border-border transition-transform group-hover:scale-110",
                            currentBackground === color &&
                              "ring-2 ring-ring ring-offset-1 ring-offset-popover",
                          )}
                          style={{
                            backgroundColor: swatchColor(color, "background"),
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {supportsTextColor && (
                <div className="flex flex-col gap-1.5">
                  <div className="px-0.5 type-supporting font-medium text-muted-foreground">
                    Text
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {BLOCKNOTE_COLOR_TOKENS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Text ${color}`}
                        aria-pressed={currentTextColor === color}
                        className="density-icon-standard group grid place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        onClick={() => applyProps({ textColor: color })}
                      >
                        <span
                          className={cn(
                            "size-5 rounded-full border border-border transition-transform group-hover:scale-110",
                            currentTextColor === color &&
                              "ring-2 ring-ring ring-offset-1 ring-offset-popover",
                          )}
                          style={{
                            backgroundColor: swatchColor(color, "text"),
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {(supportsBackground || supportsTextColor) && <Separator />}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="density-target w-full justify-center gap-2 font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={removeBlock}
              >
                <Trash2 className="size-3" />
                Delete block
              </Button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
