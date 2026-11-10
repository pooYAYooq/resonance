import type { Block } from "@blocknote/core";
import { BlockNoteEditor } from "@blocknote/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { getMoveEligibility } from "./AuthoringSideMenu";
import { BlockHandleMenu } from "./BlockHandleMenu";
import { editorSchema } from "./PostBodyEditor";

type BuildEditorOptions = NonNullable<
  Parameters<typeof BlockNoteEditor.create>[0]
>;
type TestEditor = ReturnType<typeof buildEditor>;
type TestBlock = TestEditor["document"][number];

function buildEditor(
  initialContent: BuildEditorOptions["initialContent"] = [
    { type: "paragraph", content: "One" },
  ],
) {
  return BlockNoteEditor.create({
    schema: editorSchema,
    initialContent,
  });
}

function sideMenuStub() {
  return {
    blockDragStart: vi.fn(),
    blockDragEnd: vi.fn(),
    freezeMenu: vi.fn(),
    unfreezeMenu: vi.fn(),
  };
}

function blockTexts(editor: TestEditor) {
  return editor.document.map((candidate) =>
    (candidate.content as { text?: string }[])
      .map((item) => item.text ?? "")
      .join(""),
  );
}

/**
 * Mirrors the authoring side menu: recomputes move eligibility from the live
 * editor whenever a menu action moves the handled block.
 */
function MoveHarness({
  editor,
  block,
  onBlockMoved,
}: {
  editor: TestEditor;
  block: TestBlock;
  onBlockMoved?: (block: Block) => void;
}) {
  const [, setRevision] = useState(0);
  const current = editor.getBlock(block.id) ?? block;
  const eligibility = getMoveEligibility(editor as never, current.id);

  return (
    <BlockHandleMenu
      editor={editor as never}
      block={current as never}
      canMoveDown={eligibility.canMoveDown}
      canMoveUp={eligibility.canMoveUp}
      sideMenu={sideMenuStub()}
      onBlockMoved={(moved) => {
        onBlockMoved?.(moved);
        setRevision((revision) => revision + 1);
      }}
    />
  );
}

function renderHandle(withInteractionObserver = false) {
  const editor = buildEditor();
  const sideMenu = sideMenuStub();
  const onInteractionChange = vi.fn();
  render(
    <BlockHandleMenu
      editor={editor as never}
      block={editor.document[0] as never}
      sideMenu={sideMenu}
      onInteractionChange={
        withInteractionObserver ? onInteractionChange : undefined
      }
    />,
  );
  return {
    editor,
    sideMenu,
    onInteractionChange,
    handle: screen.getByRole("button", { name: "Open block menu" }),
  };
}

describe("block drag handle menu", () => {
  it.each([
    ["up", ["Two", "Three", "One", "Four"]],
    ["down", ["One", "Four", "Two", "Three"]],
  ])("moves the complete selected block range %s", (direction, expected) => {
    const editor = buildEditor([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
      { type: "paragraph", content: "Three" },
      { type: "paragraph", content: "Four" },
    ]);
    const positions: Record<string, number> = {};
    editor.prosemirrorState.doc.descendants((node, position) => {
      if (node.isText && node.text) positions[node.text] = position;
    });
    editor._tiptapEditor.commands.setTextSelection({
      from: positions.Two,
      to: positions.Three + "Three".length,
    });
    expect(editor.getSelection()?.blocks).toHaveLength(2);
    render(<MoveHarness editor={editor} block={editor.document[1]} />);
    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: `Move ${direction}` }));
    expect(blockTexts(editor)).toEqual(expected);
  });
  it("offers adding a block from the handle menu", async () => {
    const editor = buildEditor();
    const onChooseBlock = vi.fn();
    const action = vi.fn();
    render(
      <BlockHandleMenu
        editor={editor as never}
        block={editor.document[0] as never}
        sideMenu={sideMenuStub()}
        onChooseBlock={onChooseBlock}
        blockChoices={[{ title: "Paragraph", onItemClick: action }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    await vi.waitFor(() =>
      expect(document.body).toHaveAttribute("data-scroll-locked"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    expect(screen.getByText("Choose a block")).toBeVisible();
    expect(onChooseBlock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Paragraph" }));
    await vi.waitFor(() => expect(onChooseBlock).toHaveBeenCalledWith(action));
    await vi.waitFor(() =>
      expect(document.body).not.toHaveAttribute("data-scroll-locked"),
    );
  });
  it("does not open on mousedown and opens on a single click", () => {
    const { sideMenu, handle } = renderHandle();

    fireEvent.mouseDown(handle);
    expect(screen.queryByText("Delete block")).toBeNull();

    fireEvent.click(handle);
    expect(screen.getByText("Delete block")).toBeVisible();
    expect(screen.getByText("Delete block").closest("button")).toHaveClass(
      "justify-center",
    );
    expect(sideMenu.freezeMenu).toHaveBeenCalled();
  });

  it("keeps the handle draggable and wires drag to the side menu", () => {
    const { sideMenu, handle, onInteractionChange } = renderHandle(true);

    expect(handle).toHaveAttribute("draggable", "true");
    fireEvent.dragStart(handle, { dataTransfer: { setData: vi.fn() } });
    expect(sideMenu.blockDragStart).toHaveBeenCalled();
    expect(onInteractionChange).toHaveBeenCalledWith("drag", true);
    fireEvent.dragEnd(handle);
    expect(sideMenu.blockDragEnd).toHaveBeenCalled();
    expect(onInteractionChange).toHaveBeenCalledWith("drag", false);
  });

  it("reports an open popover to its side-menu owner", () => {
    const { handle, onInteractionChange } = renderHandle(true);
    fireEvent.click(handle);
    expect(onInteractionChange).toHaveBeenCalledWith("popover", true);
  });

  it("reports a closed popover after Escape", async () => {
    const { handle, onInteractionChange } = renderHandle(true);
    fireEvent.click(handle);
    expect(onInteractionChange).toHaveBeenCalledWith("popover", true);

    fireEvent.keyDown(document, { key: "Escape" });

    await vi.waitFor(() =>
      expect(onInteractionChange).toHaveBeenCalledWith("popover", false),
    );
  });

  it("deletes the block from the menu", () => {
    const { editor, sideMenu, handle } = renderHandle();

    fireEvent.click(handle);
    fireEvent.click(screen.getByText("Delete block"));

    expect(editor.document).toHaveLength(1);
    expect(editor.document[0].content).toEqual([]);
    expect(sideMenu.unfreezeMenu).toHaveBeenCalled();
  });

  it("moves the selected block down and keeps the menu open", () => {
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: [
        { type: "paragraph", content: "One" },
        { type: "paragraph", content: "Two" },
      ],
    });
    const targetId = editor.document[0].id;
    render(
      <BlockHandleMenu
        editor={editor as never}
        block={editor.document[0] as never}
        canMoveDown
        canMoveUp={false}
        sideMenu={sideMenuStub()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    expect(blockTexts(editor)).toEqual(["Two", "One"]);
    expect(editor.document[1].id).toBe(targetId);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
  });

  it("derives movement eligibility across nesting boundaries", () => {
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: [
        {
          type: "bulletListItem",
          content: "Parent",
          children: [{ type: "bulletListItem", content: "Child" }],
        },
        { type: "bulletListItem", content: "After" },
      ],
    });
    const after = editor.document[1];
    expect(getMoveEligibility(editor as never, after.id)).toEqual({
      canMoveDown: false,
      canMoveUp: true,
    });

    editor.moveBlocksUp(after.id);

    const moved = editor.document[0].children[1];
    expect(getMoveEligibility(editor as never, moved.id)).toEqual({
      canMoveDown: true,
      canMoveUp: true,
    });
  });

  it("moves a nested block down from the menu", () => {
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: [
        {
          type: "bulletListItem",
          content: "Parent",
          children: [
            { type: "bulletListItem", content: "One" },
            { type: "bulletListItem", content: "Two" },
          ],
        },
      ],
    });
    const nested = editor.document[0].children[0];
    const targetId = nested.id;

    render(
      <BlockHandleMenu
        editor={editor as never}
        block={nested as never}
        canMoveDown
        canMoveUp={false}
        sideMenu={sideMenuStub()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    expect(
      editor.document[0].children.map((candidate) =>
        (candidate.content as { text?: string }[])
          .map((item) => item.text ?? "")
          .join(""),
      ),
    ).toEqual(["Two", "One"]);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
  });

  it("moves the handled block rather than the block holding the caret", () => {
    const editor = buildEditor([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
      { type: "paragraph", content: "Three" },
    ]);
    const targetId = editor.document[0].id;
    editor.setTextCursorPosition(editor.document[2]);

    render(
      <BlockHandleMenu
        editor={editor as never}
        block={editor.document[0] as never}
        canMoveDown
        canMoveUp={false}
        sideMenu={sideMenuStub()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    expect(blockTexts(editor)).toEqual(["Two", "One", "Three"]);
    expect(editor.document[1].id).toBe(targetId);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
  });

  it("moves the handled block through four consecutive Move down presses", () => {
    const editor = buildEditor([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
      { type: "paragraph", content: "Three" },
      { type: "paragraph", content: "Four" },
      { type: "paragraph", content: "Five" },
    ]);
    const targetId = editor.document[0].id;
    const onBlockMoved = vi.fn();
    render(
      <MoveHarness
        editor={editor}
        block={editor.document[0] as never}
        onBlockMoved={onBlockMoved}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    expect(screen.getByRole("button", { name: "Move up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeEnabled();

    for (let move = 0; move < 4; move += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Move down" }));
      expect(screen.getByText("Delete block")).toBeVisible();
      expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    }

    expect(blockTexts(editor)).toEqual(["Two", "Three", "Four", "Five", "One"]);
    expect(screen.getByRole("button", { name: "Move up" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeDisabled();
    expect(onBlockMoved).toHaveBeenCalledTimes(4);
    expect(
      onBlockMoved.mock.calls.map(([moved]) => (moved as Block).id),
    ).toEqual([targetId, targetId, targetId, targetId]);
  });

  it("updates disabled move boundaries when moving to an edge and back", () => {
    const editor = buildEditor([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
    ]);
    const targetId = editor.document[0].id;
    render(<MoveHarness editor={editor} block={editor.document[0] as never} />);

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    expect(screen.getByRole("button", { name: "Move up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Move down" }));
    expect(editor.document[1].id).toBe(targetId);
    expect(screen.getByRole("button", { name: "Move up" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Move up" }));
    expect(editor.document[0].id).toBe(targetId);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByRole("button", { name: "Move up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeEnabled();
    expect(blockTexts(editor)).toEqual(["One", "Two"]);
  });

  it("moves a nested block out of and back into its parent", () => {
    const editor = buildEditor([
      {
        type: "bulletListItem",
        content: "Parent",
        children: [
          { type: "bulletListItem", content: "One" },
          { type: "bulletListItem", content: "Two" },
        ],
      },
    ]);
    const target = editor.document[0].children[1];
    const targetId = target.id;
    render(<MoveHarness editor={editor} block={target as never} />);

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    expect(screen.getByRole("button", { name: "Move down" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    expect(editor.document[1].id).toBe(targetId);
    expect(editor.document[0].children).toHaveLength(1);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
    expect(screen.getByRole("button", { name: "Move up" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Move up" }));

    expect(editor.document[0].children[1].id).toBe(targetId);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
    expect(
      editor.document[0].children.map((candidate) =>
        (candidate.content as { text?: string }[])
          .map((item) => item.text ?? "")
          .join(""),
      ),
    ).toEqual(["One", "Two"]);
    expect(screen.getByRole("button", { name: "Move up" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeEnabled();
  });

  it("applies a background color to the block", () => {
    const { editor, sideMenu, handle } = renderHandle();

    fireEvent.click(handle);
    fireEvent.click(screen.getByRole("button", { name: "Background red" }));

    expect(
      (editor.document[0].props as Record<string, unknown>).backgroundColor,
    ).toBe("red");
    expect(sideMenu.unfreezeMenu).toHaveBeenCalled();
  });

  it("does not throw when the captured block is stale", () => {
    const editor = buildEditor();
    const sideMenu = sideMenuStub();
    const staleBlock = { ...editor.document[0], id: "stale-block-id" };
    render(
      <BlockHandleMenu
        editor={editor as never}
        block={staleBlock as never}
        sideMenu={sideMenu}
      />,
    );

    const handle = screen.getByRole("button", { name: "Open block menu" });
    fireEvent.click(handle);
    expect(() =>
      fireEvent.click(screen.getByRole("button", { name: "Background red" })),
    ).not.toThrow();

    fireEvent.click(handle);
    expect(() =>
      fireEvent.click(screen.getByText("Delete block")),
    ).not.toThrow();
    expect(editor.document).toHaveLength(1);
  });
});
