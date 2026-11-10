import { BlockNoteEditor } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/shadcn";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AuthoringSideMenuController } from "./AuthoringSideMenu";
import { editorSchema } from "./PostBodyEditor";

const anchor = vi.hoisted(() => ({
  element: null as Element | null,
  nextToken: 1,
}));

vi.mock("@blocknote/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@blocknote/react")>();
  return {
    ...actual,
    GenericPopover: ({
      children,
      reference,
    }: {
      children: React.ReactNode;
      reference?: { element?: Element };
    }) => {
      const element = reference?.element;
      anchor.element = element ?? null;
      if (element instanceof Element && !element.hasAttribute("data-anchor")) {
        element.setAttribute("data-anchor", String(anchor.nextToken));
        anchor.nextToken += 1;
      }
      return <div>{children}</div>;
    },
  };
});

function rect(top: number, height: number): DOMRect {
  return {
    bottom: top + height,
    height,
    left: 0,
    right: 800,
    toJSON: () => ({}),
    top,
    width: 800,
    x: 0,
    y: top,
  } as DOMRect;
}

beforeAll(() => {
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect(0, 40)],
  });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect(0, 40),
  });
  Object.defineProperty(Element.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect(0, 40)],
  });
  Object.defineProperty(Element.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: Element) {
      const text = this.textContent?.trim() ?? "";
      if (this.classList.contains("bn-editor")) return rect(0, 600);
      if (this.classList.contains("bn-block-group")) return rect(0, 600);
      if (this.matches('[data-node-type="blockContainer"]')) {
        return rect(text === "Two" ? 40 : 0, 40);
      }
      return rect(0, 40);
    },
  });
});

describe("authoring side-menu anchor", () => {
  it("re-anchors the open menu to the block a move action targets", () => {
    const editor = BlockNoteEditor.create({
      schema: editorSchema,
      initialContent: [
        { type: "paragraph", content: "One" },
        { type: "paragraph", content: "Two" },
      ],
    });
    const targetId = editor.document[0].id;
    render(
      <BlockNoteView editor={editor} sideMenu={false}>
        <AuthoringSideMenuController />
      </BlockNoteView>,
    );

    const blockSelector = `[data-node-type="blockContainer"][data-id="${targetId}"]`;
    const originalElement = document.querySelector(blockSelector);
    expect(originalElement).not.toBeNull();

    Object.defineProperty(document, "elementsFromPoint", {
      configurable: true,
      value: () => [originalElement],
    });
    act(() => {
      fireEvent.mouseMove(editor.domElement!, {
        bubbles: true,
        clientX: 10,
        clientY: 10,
      });
    });

    expect(anchor.element).toBe(originalElement);
    fireEvent.click(screen.getByRole("button", { name: "Open block menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Move down" }));

    const movedElement = document.querySelector(blockSelector);
    expect(movedElement).not.toBe(originalElement);
    expect(anchor.element).toBe(movedElement);
    expect(editor.getTextCursorPosition().block.id).toBe(targetId);
    expect(screen.getByText("Delete block")).toBeVisible();
    expect(screen.getByRole("button", { name: "Move up" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move down" })).toBeDisabled();
  });
});
