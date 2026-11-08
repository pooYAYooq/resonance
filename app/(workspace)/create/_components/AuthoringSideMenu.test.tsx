import { BlockNoteEditor } from "@blocknote/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getMoveEligibility } from "./AuthoringSideMenu";
import { BlockHandleMenu } from "./BlockHandleMenu";
import { editorSchema } from "./PostBodyEditor";

function buildEditor() {
  return BlockNoteEditor.create({
    schema: editorSchema,
    initialContent: [{ type: "paragraph", content: "One" }],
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

  it("moves the block down from the menu", () => {
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: [
        { type: "paragraph", content: "One" },
        { type: "paragraph", content: "Two" },
      ],
    });
    const sideMenu = sideMenuStub();
    render(
      <BlockHandleMenu
        editor={editor as never}
        block={editor.document[0] as never}
        canMoveDown
        canMoveUp={false}
        sideMenu={sideMenu}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    const texts = editor.document.map((candidate) =>
      (candidate.content as { text?: string }[])
        .map((item) => item.text ?? "")
        .join(""),
    );
    expect(texts).toEqual(["Two", "One"]);
    expect(sideMenu.unfreezeMenu).toHaveBeenCalled();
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

    const sideMenu = sideMenuStub();
    render(
      <BlockHandleMenu
        editor={editor as never}
        block={nested as never}
        canMoveDown
        canMoveUp={false}
        sideMenu={sideMenu}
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
