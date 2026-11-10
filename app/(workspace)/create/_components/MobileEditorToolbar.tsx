"use client";

import {
  FormattingToolbar,
  getDefaultReactSlashMenuItems,
  useBlockNoteEditor,
  useEditorSelectionChange,
  useEditorState,
  type DefaultReactSuggestionItem,
} from "@blocknote/react";
import { Bold, GripVertical, KeyboardOff, Palette, Plus } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  BlockActions,
  ColorSection,
  InsertionPanel,
  PanelShell,
  preventSelectionLoss,
  type MobileEditorColorToken,
} from "./MobileEditorPanels";
import {
  BodyFormattingToolbarGroups,
  getBodyBlockTypeSelectItems,
} from "./BodyFormattingToolbar";
import { getMoveEligibility } from "./AuthoringSideMenu";

type PanelId = "insert" | "format" | "actions" | "color";
type ActionsView = "actions" | "insert";
type ColorFeedback = {
  text: MobileEditorColorToken | null;
  background: MobileEditorColorToken | null;
};

const TOUCH_LAYOUT_QUERY = "(max-width: 47.999rem), (pointer: coarse)";
const TOOLBAR_HEIGHT = 56;
const PANEL_GAP = 8;

/**
 * The touch editor uses a bottom toolbar instead of BlockNote's floating
 * formatting toolbar and block handle. Keep the query in one place so the
 * editor can avoid mounting the desktop controls it replaces.
 */
export function useTouchEditorLayout() {
  const [touchLayout, setTouchLayout] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia(TOUCH_LAYOUT_QUERY);
    const update = () => setTouchLayout(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return touchLayout;
}

/**
 * Tracks the visual viewport so the toolbar and its panels stay above the
 * software keyboard. Chrome can also resize the layout viewport; the visual
 * viewport measurement covers iOS Safari and Android where it does not.
 */
function useMobileKeyboardViewport() {
  const [viewportBottom, setViewportBottom] = useState<number | null>(null);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const viewport = window.visualViewport;
    const update = () => {
      const height = viewport?.height ?? window.innerHeight;
      setViewportHeight(height);
      // Both offsetTop and fixed-position top use layout viewport coordinates.
      // The visible bottom may exceed innerHeight when Chrome pans for a caret.
      setViewportBottom((viewport?.offsetTop ?? 0) + height);
    };

    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return { viewportBottom, viewportHeight };
}

function describeBlock(block: {
  type: string;
  props: Record<string, unknown>;
}) {
  switch (block.type) {
    case "heading":
      return `Heading ${String(block.props.level ?? "")}`.trim();
    case "paragraph":
      return "Paragraph";
    case "quote":
      return "Quote";
    case "bulletListItem":
      return "Bullet list";
    case "numberedListItem":
      return "Numbered list";
    case "checkListItem":
      return "Check list";
    case "toggleListItem":
      return "Toggle list";
    case "codeBlock":
      return "Code block";
    case "divider":
      return "Divider";
    case "table":
      return "Table";
    case "image":
      return "Image";
    case "video":
      return "Video";
    case "audio":
      return "Audio";
    default:
      return block.type;
  }
}

function ToolbarButton({
  label,
  text,
  icon,
  expanded,
  onClick,
}: {
  label: string;
  text: string;
  icon: ReactNode;
  expanded?: boolean;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : "dialog"}
      aria-controls={expanded ? "mobile-editor-panel" : undefined}
      className="density-mobile-editor-toolbar-button h-auto flex-1 flex-col gap-0.5 font-medium"
      onPointerDown={preventSelectionLoss}
      onMouseDown={preventSelectionLoss}
      onClick={onClick}
    >
      <span aria-hidden="true" className="[&>svg]:size-4">
        {icon}
      </span>
      <span className="max-w-full truncate">{text}</span>
    </Button>
  );
}

/**
 * The primary touch authoring toolbar. It replaces the floating block handle
 * and selection toolbar with one predictable bottom control strip and shared,
 * internally scrolling panels. Desktop keeps BlockNote's native controls.
 */
export function MobileEditorToolbar() {
  const editor = useBlockNoteEditor();
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [actionsView, setActionsView] = useState<ActionsView>("actions");
  const [insertQuery, setInsertQuery] = useState("");
  const [autoFocusPanel, setAutoFocusPanel] = useState(false);
  const [colorFeedback, setColorFeedback] = useState<ColorFeedback>({
    text: null,
    background: null,
  });
  const { viewportBottom, viewportHeight } = useMobileKeyboardViewport();

  const live = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const selected = current.getSelection()?.blocks ?? [];
      const target = selected[0] ?? current.getTextCursorPosition().block;
      const last = selected[selected.length - 1] ?? target;
      const styles = current.getActiveStyles();
      return {
        blockId: target.id,
        blockLabel: describeBlock(target),
        blockTextColor:
          "textColor" in target.props
            ? (target.props.textColor as MobileEditorColorToken)
            : undefined,
        blockBackgroundColor:
          "backgroundColor" in target.props
            ? (target.props.backgroundColor as MobileEditorColorToken)
            : undefined,
        canMoveUp: getMoveEligibility(current, target.id).canMoveUp,
        canMoveDown: getMoveEligibility(current, last.id).canMoveDown,
        textColor:
          typeof styles.textColor === "string"
            ? (styles.textColor as MobileEditorColorToken)
            : "default",
        backgroundColor:
          typeof styles.backgroundColor === "string"
            ? (styles.backgroundColor as MobileEditorColorToken)
            : "default",
      };
    },
  });

  // A collapsed cursor keeps the chosen color as a stored mark, which
  // `getActiveStyles()` does not report. Keep the chosen swatch highlighted
  // until the selection moves to another editing context.
  useEditorSelectionChange(
    () => setColorFeedback({ text: null, background: null }),
    editor,
  );

  const insertionItems = useMemo(
    () => [
      {
        title: "Line break",
        subtext: "Start a new line in the same block",
        group: "Text",
        aliases: ["newline", "soft break"],
        onItemClick: () => editor.insertInlineContent("\n"),
      },
      ...getDefaultReactSlashMenuItems(editor),
    ],
    [editor],
  );
  const blockTypeItems = useMemo(
    () => getBodyBlockTypeSelectItems(editor),
    [editor],
  );

  const closePanel = useCallback(() => {
    setPanel(null);
    setActionsView("actions");
    setInsertQuery("");
    setAutoFocusPanel(false);
    editor.focus();
  }, [editor]);

  useEffect(() => {
    if (!panel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closePanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panel, closePanel]);

  const togglePanel = (
    next: PanelId,
    event?: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    if (panel === next) {
      closePanel();
      return;
    }
    setAutoFocusPanel((event?.detail ?? 1) === 0);
    setPanel(next);
    if (next === "actions") setActionsView("actions");
    if (next === "insert") setInsertQuery("");
  };

  const resolveTarget = () => {
    return (
      editor.getBlock(live.blockId) ?? editor.getTextCursorPosition().block
    );
  };

  const moveBlock = (direction: "up" | "down") => {
    const target = resolveTarget();
    const selected = editor.getSelection()?.blocks ?? [];
    if (!selected.some((block) => block.id === target.id)) {
      editor.setTextCursorPosition(target);
    }
    if (direction === "up") editor.moveBlocksUp();
    else editor.moveBlocksDown();
  };

  const removeBlock = () => {
    const target = resolveTarget();
    const selected = editor.getSelection()?.blocks ?? [];
    const blocks = selected.some((block) => block.id === target.id)
      ? selected
      : [target];
    editor.removeBlocks(blocks);
    closePanel();
  };

  const chooseBlock = (item: DefaultReactSuggestionItem) => {
    setPanel(null);
    setActionsView("actions");
    setInsertQuery("");
    window.setTimeout(() => {
      item.onItemClick();
      editor.focus();
    }, 0);
  };

  const applyColor = (
    kind: "text" | "background",
    token: MobileEditorColorToken,
    keyboard: boolean,
  ) => {
    setColorFeedback((current) => ({ ...current, [kind]: token }));
    if (kind === "text") {
      if (token === "default") editor.removeStyles({ textColor: token });
      else editor.addStyles({ textColor: token });
    } else if (token === "default") {
      editor.removeStyles({ backgroundColor: token });
    } else {
      editor.addStyles({ backgroundColor: token });
    }
    // Match BlockNote's color picker: applying a style must keep the keyboard
    // open and return the caret to the preserved selection.
    if (!keyboard) window.setTimeout(() => editor.focus(), 0);
  };

  const dismissKeyboard = () => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    editor.domElement?.blur();
  };

  const panelMaxHeight =
    viewportHeight === null
      ? undefined
      : Math.max(
          160,
          Math.min(
            viewportHeight * 0.65,
            480,
            viewportHeight - TOOLBAR_HEIGHT - PANEL_GAP - 16,
          ),
        );

  const overlayStyle = {
    "--mobile-editor-viewport-bottom":
      viewportBottom === null ? "100dvh" : `${viewportBottom}px`,
  } as CSSProperties;

  const title =
    panel === "insert"
      ? "Insert block"
      : panel === "format"
        ? "Format text"
        : panel === "actions"
          ? "Block actions"
          : "Colors";
  const description =
    panel === "insert"
      ? "Search or browse the supported blocks, then insert at the cursor."
      : panel === "format"
        ? "Format the selected text or the current block."
        : panel === "actions"
          ? "Add, move, or remove the current block."
          : "Applies to the selected text. Choose Default to reset.";

  return (
    <div
      data-mobile-editor-overlay
      style={overlayStyle}
      className="density-mobile-editor-overlay pointer-events-none"
    >
      {panel && panel !== "actions" && (
        <PanelShell
          title={title}
          description={description}
          onClose={closePanel}
          maxHeight={panelMaxHeight}
          autoFocus={autoFocusPanel}
        >
          {panel === "insert" && (
            <InsertionPanel
              items={insertionItems}
              query={insertQuery}
              onQueryChange={setInsertQuery}
              onChoose={chooseBlock}
            />
          )}
          {panel === "format" && (
            <div
              onClick={(event) => {
                if (event.detail !== 0 || !(event.target instanceof Element))
                  return;
                const button = event.target.closest<HTMLButtonElement>(
                  'button[data-test="bold"], button[data-test="italic"], button[data-test="underline"], button[data-test="strike"]',
                );
                if (button && event.currentTarget.contains(button))
                  button.focus({ preventScroll: true });
              }}
            >
              <FormattingToolbar blockTypeSelectItems={blockTypeItems}>
                <BodyFormattingToolbarGroups
                  excludeKeys={["colorStyleButton"]}
                />
              </FormattingToolbar>
            </div>
          )}
          {panel === "color" && (
            <div className="flex flex-col gap-5">
              <ColorSection
                kind="text"
                current={colorFeedback.text ?? live.textColor}
                onSelect={(token, keyboard) =>
                  applyColor("text", token, keyboard)
                }
              />
              <ColorSection
                kind="background"
                current={colorFeedback.background ?? live.backgroundColor}
                onSelect={(token, keyboard) =>
                  applyColor("background", token, keyboard)
                }
              />
              {live.blockTextColor !== undefined && (
                <ColorSection
                  scope="block"
                  kind="text"
                  current={live.blockTextColor}
                  onSelect={(token) =>
                    editor.updateBlock(resolveTarget(), {
                      props: { textColor: token },
                    })
                  }
                />
              )}
              {live.blockBackgroundColor !== undefined && (
                <ColorSection
                  scope="block"
                  kind="background"
                  current={live.blockBackgroundColor}
                  onSelect={(token) =>
                    editor.updateBlock(resolveTarget(), {
                      props: { backgroundColor: token },
                    })
                  }
                />
              )}
            </div>
          )}
        </PanelShell>
      )}
      {panel === "actions" && actionsView === "actions" && (
        <PanelShell
          title={title}
          description={description}
          onClose={closePanel}
          maxHeight={panelMaxHeight}
          autoFocus={autoFocusPanel}
        >
          <BlockActions
            blockLabel={live.blockLabel}
            canMoveUp={live.canMoveUp}
            canMoveDown={live.canMoveDown}
            onAdd={(event) => {
              setAutoFocusPanel(event.detail === 0);
              setActionsView("insert");
            }}
            onMove={moveBlock}
            onDelete={removeBlock}
          />
        </PanelShell>
      )}
      {panel === "actions" && actionsView === "insert" && (
        <PanelShell
          title="Insert block"
          description="Search or browse the supported blocks, then insert at the cursor."
          onClose={closePanel}
          onBack={(event) => {
            setAutoFocusPanel(event.detail === 0);
            setActionsView("actions");
          }}
          maxHeight={panelMaxHeight}
          autoFocus={autoFocusPanel}
        >
          <InsertionPanel
            items={insertionItems}
            query={insertQuery}
            onQueryChange={setInsertQuery}
            onChoose={chooseBlock}
          />
        </PanelShell>
      )}
      <div
        role="toolbar"
        aria-label="Writing tools"
        aria-orientation="horizontal"
        data-mobile-editor-toolbar
        className="density-mobile-editor-toolbar pointer-events-auto fixed inset-x-0 z-40 border-t border-border bg-popover/95"
      >
        <div className="density-mobile-editor-toolbar-inner mx-auto flex w-full items-stretch gap-1 p-1.5">
          <ToolbarButton
            label="Insert block"
            text="Insert"
            icon={<Plus />}
            expanded={
              panel === "insert" ||
              (panel === "actions" && actionsView === "insert")
            }
            onClick={(event) => togglePanel("insert", event)}
          />
          <ToolbarButton
            label="Format text"
            text="Format"
            icon={<Bold />}
            expanded={panel === "format"}
            onClick={(event) => togglePanel("format", event)}
          />
          <ToolbarButton
            label="Block actions"
            text="Actions"
            icon={<GripVertical />}
            expanded={panel === "actions"}
            onClick={(event) => togglePanel("actions", event)}
          />
          <ToolbarButton
            label="Colors"
            text="Colors"
            icon={<Palette />}
            expanded={panel === "color"}
            onClick={(event) => togglePanel("color", event)}
          />
          <ToolbarButton
            label="Dismiss keyboard"
            text="Done"
            icon={<KeyboardOff />}
            onClick={dismissKeyboard}
          />
        </div>
      </div>
    </div>
  );
}
