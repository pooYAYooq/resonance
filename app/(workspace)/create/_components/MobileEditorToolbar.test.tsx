import { readFileSync } from "node:fs";
import { BlockNoteEditor } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/shadcn";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { MobileEditorToolbar } from "./MobileEditorToolbar";
import { editorSchema } from "./PostBodyEditor";

const jsdomRect = {
  bottom: 0,
  height: 0,
  left: 0,
  right: 0,
  toJSON: () => ({}),
  top: 0,
  width: 0,
  x: 0,
  y: 0,
} as DOMRect;

beforeAll(() => {
  // jsdom has no layout; ProseMirror measures selections after programmatic
  // edits, which needs Range and element rects.
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [jsdomRect],
  });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => jsdomRect,
  });
  Object.defineProperty(Element.prototype, "getClientRects", {
    configurable: true,
    value: () => [jsdomRect],
  });
  Object.defineProperty(Element.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => jsdomRect,
  });
});

type BuildEditorOptions = NonNullable<
  Parameters<typeof BlockNoteEditor.create>[0]
>;
type TestEditor = ReturnType<typeof buildEditor>;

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

function renderToolbar(initialContent?: BuildEditorOptions["initialContent"]) {
  const editor = buildEditor(initialContent);
  render(
    <BlockNoteView editor={editor} formattingToolbar={false} sideMenu={false}>
      <MobileEditorToolbar />
    </BlockNoteView>,
  );
  return editor;
}

function selectFirstText(editor: TestEditor) {
  let range: { from: number; to: number } | undefined;
  editor.prosemirrorState.doc.descendants((node, position) => {
    if (range || !node.isText || !node.text) return;
    range = { from: position, to: position + node.text.length };
  });
  if (!range) throw new Error("Expected selectable text");
  const selectedRange = range;
  act(() => {
    editor._tiptapEditor.commands.setTextSelection(selectedRange);
  });
  editor.focus();
  return selectedRange;
}

function firstTextStyles(editor: TestEditor) {
  const content = editor.document[0].content as
    | { styles?: Record<string, unknown> }[]
    | undefined;
  return content?.[0]?.styles ?? {};
}

describe("mobile editor toolbar", () => {
  it("keeps keyboard focus in the format panel for consecutive styles", async () => {
    const user = userEvent.setup();
    const editor = renderToolbar([
      { type: "paragraph", content: "Hello world" },
    ]);
    selectFirstText(editor);
    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    const bold = screen.getByRole("button", { name: "Bold" });
    bold.focus();
    await user.keyboard("{Enter}");
    expect(bold).toHaveFocus();
    await user.tab();
    const italic = screen.getByRole("button", { name: "Italic" });
    expect(italic).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(italic).toHaveFocus();
    expect(firstTextStyles(editor)).toMatchObject({ bold: true, italic: true });
  });
  it("keeps the full selected block name in the selector when the type changes", async () => {
    const editor = renderToolbar([{ type: "paragraph", content: "Hello" }]);
    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    expect(
      screen.getByRole("combobox", { name: "Block type" }),
    ).toHaveTextContent("Paragraph");
    act(() => {
      editor.updateBlock(editor.document[0], { type: "numberedListItem" });
    });
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Block type" }),
      ).toHaveTextContent("Numbered List"),
    );
  });
  it("shows active formatting after toggling bold at a collapsed cursor", async () => {
    const editor = renderToolbar([{ type: "paragraph", content: "Hello" }]);
    editor.setTextCursorPosition(editor.document[0], "end");
    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    const bold = screen.getByRole("button", { name: "Bold" });
    fireEvent.click(bold);
    await waitFor(() => expect(bold).toHaveAttribute("aria-pressed", "true"));
  });
  it("does not animate viewport-driven toolbar or panel positioning", () => {
    const css = readFileSync("app/globals.css", "utf8");
    for (const selector of [
      "density-mobile-editor-toolbar",
      "density-mobile-editor-panel",
    ]) {
      const rule = css.match(new RegExp(`\\.${selector} \\{([^}]*)\\}`));
      expect(rule?.[1]).toBeDefined();
      expect(rule?.[1]).not.toMatch(/transition\s*:/);
    }
  });

  it("follows visual viewport scroll and resets when the keyboard closes", () => {
    const viewport = new EventTarget() as VisualViewport;
    Object.defineProperties(viewport, {
      height: { configurable: true, value: 446 },
      offsetTop: { configurable: true, value: 0 },
    });
    const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: viewport,
    });
    const innerHeight = Object.getOwnPropertyDescriptor(window, "innerHeight");
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 775,
    });
    try {
      renderToolbar();
      const overlay = screen.getByRole("toolbar", {
        name: "Writing tools",
      }).parentElement!;
      expect(
        overlay.style.getPropertyValue("--mobile-editor-viewport-bottom"),
      ).toBe("446px");
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        value: 30,
      });
      act(() => viewport.dispatchEvent(new Event("scroll")));
      expect(
        overlay.style.getPropertyValue("--mobile-editor-viewport-bottom"),
      ).toBe("476px");
      // Chrome can pan the visible viewport beyond the layout viewport.
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: 764,
      });
      Object.defineProperty(viewport, "height", {
        configurable: true,
        value: 465,
      });
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        value: 358,
      });
      act(() => viewport.dispatchEvent(new Event("scroll")));
      expect(
        overlay.style.getPropertyValue("--mobile-editor-viewport-bottom"),
      ).toBe("823px");
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: 775,
      });
      Object.defineProperty(viewport, "height", {
        configurable: true,
        value: 775,
      });
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        value: 0,
      });
      act(() => viewport.dispatchEvent(new Event("resize")));
      expect(
        overlay.style.getPropertyValue("--mobile-editor-viewport-bottom"),
      ).toBe("775px");
    } finally {
      if (original) Object.defineProperty(window, "visualViewport", original);
      else Reflect.deleteProperty(window, "visualViewport");
      if (innerHeight)
        Object.defineProperty(window, "innerHeight", innerHeight);
    }
  });

  it("inserts a line break in the current paragraph", async () => {
    const editor = renderToolbar([{ type: "paragraph", content: "Hello" }]);
    editor.setTextCursorPosition(editor.document[0], "end");
    fireEvent.click(screen.getByRole("button", { name: "Insert block" }));
    fireEvent.click(screen.getByRole("button", { name: /Line break/ }));
    await waitFor(() => {
      expect(editor.document).toHaveLength(1);
      expect(JSON.stringify(editor.document[0].content)).toContain("\\n");
    });
  });
  it("exposes the writing toolbar and its primary actions", () => {
    renderToolbar();
    const toolbar = screen.getByRole("toolbar", { name: "Writing tools" });
    for (const name of [
      "Insert block",
      "Format text",
      "Block actions",
      "Colors",
      "Dismiss keyboard",
    ]) {
      expect(within(toolbar).getByRole("button", { name })).toBeVisible();
    }
  });

  it("keeps primary controls keyboard reachable", async () => {
    const user = userEvent.setup();
    renderToolbar();
    const insert = screen.getByRole("button", { name: "Insert block" });
    insert.focus();
    expect(insert).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Format text" })).toHaveFocus();
  });

  it("moves keyboard focus into a panel opened from the keyboard", async () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    const panel = screen.getByRole("dialog", { name: "Format text" });
    await waitFor(() =>
      expect(panel.contains(document.activeElement)).toBe(true),
    );
  });

  it("dismisses the keyboard without replacing the editor", () => {
    const editor = renderToolbar();
    editor.focus();
    expect(document.activeElement).toBe(editor.domElement);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss keyboard" }));
    expect(document.activeElement).not.toBe(editor.domElement);
    expect(
      screen.getByRole("toolbar", { name: "Writing tools" }),
    ).toBeVisible();
  });

  it("moves blocks repeatedly and disables moves at both boundaries", async () => {
    const editor = renderToolbar([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
      { type: "paragraph", content: "Three" },
    ]);
    const targetId = editor.document[0].id;
    editor.setTextCursorPosition(editor.document[0]);

    fireEvent.click(screen.getByRole("button", { name: "Block actions" }));
    const panel = screen.getByRole("dialog", { name: "Block actions" });
    const moveUp = within(panel).getByRole("button", { name: "Move up" });
    const moveDown = within(panel).getByRole("button", { name: "Move down" });
    expect(moveUp).toBeDisabled();
    expect(moveDown).toBeEnabled();

    fireEvent.click(moveDown);
    expect(editor.document[1].id).toBe(targetId);
    expect(screen.getByRole("dialog", { name: "Block actions" })).toBeVisible();
    expect(
      within(panel).getByRole("button", { name: "Move up" }),
    ).toBeEnabled();
    expect(
      within(panel).getByRole("button", { name: "Move down" }),
    ).toBeEnabled();

    fireEvent.click(within(panel).getByRole("button", { name: "Move down" }));
    expect(editor.document[2].id).toBe(targetId);
    expect(
      within(panel).getByRole("button", { name: "Move down" }),
    ).toBeDisabled();

    fireEvent.click(within(panel).getByRole("button", { name: "Move up" }));
    expect(editor.document[1].id).toBe(targetId);
    expect(
      within(panel).getByRole("button", { name: "Move up" }),
    ).toBeEnabled();
    expect(
      within(panel).getByRole("button", { name: "Move down" }),
    ).toBeEnabled();
  });

  it("supports panel back and close navigation", async () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Block actions" }));
    expect(screen.getByRole("dialog", { name: "Block actions" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    expect(screen.getByRole("dialog", { name: "Insert block" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("dialog", { name: "Block actions" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    expect(
      screen.queryByRole("dialog", { name: "Block actions" }),
    ).not.toBeInTheDocument();
  });

  it("closes the open panel with Escape", async () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    expect(screen.getByRole("dialog", { name: "Format text" })).toBeVisible();

    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Format text" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("inserts a block from a searchable grouped list", async () => {
    const editor = renderToolbar([{ type: "paragraph", content: "" }]);
    editor.setTextCursorPosition(editor.document[0]);

    fireEvent.click(screen.getByRole("button", { name: "Insert block" }));
    const panel = screen.getByRole("dialog", { name: "Insert block" });
    expect(panel).toHaveStyle({ maxHeight: "480px" });
    expect(
      panel.querySelector(".density-mobile-editor-panel-body"),
    ).not.toBeNull();
    expect(
      within(panel).getByRole("heading", { name: "Headings" }),
    ).toBeVisible();
    expect(within(panel).getByRole("heading", { name: "Media" })).toBeVisible();
    for (const level of [2, 3, 4, 5, 6]) {
      expect(
        within(panel).getByRole("button", {
          name: new RegExp(`Heading ${level}`),
        }),
      ).toBeVisible();
    }
    expect(within(panel).queryByText("Heading 1")).not.toBeInTheDocument();

    const search = within(panel).getByRole("searchbox", {
      name: "Search blocks",
    });
    fireEvent.change(search, { target: { value: "quote" } });
    expect(
      within(panel).queryByRole("button", { name: /Heading 2/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: /^Quote/ }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Insert block" })).toBeNull(),
    );
    await waitFor(() => expect(editor.document[0].type).toBe("quote"));
  });

  it("reports when no block matches the search", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Insert block" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search blocks" }), {
      target: { value: "no such block" },
    });
    expect(screen.getByRole("status")).toHaveTextContent("No blocks found");
  });

  it("keeps the selection while formatting and changing colours", async () => {
    const editor = renderToolbar([
      { type: "paragraph", content: "Hello world" },
    ]);
    const selection = selectFirstText(editor);
    expect(editor.getSelectedText()).toBe("Hello world");

    fireEvent.click(screen.getByRole("button", { name: "Format text" }));
    const bold = screen.getByRole("button", { name: "Bold" });
    expect(bold).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(bold);
    await waitFor(() => expect(firstTextStyles(editor).bold).toBe(true));
    await waitFor(() => expect(bold).toHaveAttribute("aria-pressed", "true"));
    expect(editor.prosemirrorState.selection.from).toBe(selection.from);
    expect(editor.prosemirrorState.selection.to).toBe(selection.to);

    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    expect(editor.getSelectedText()).toBe("Hello world");
    fireEvent.click(screen.getByRole("button", { name: "Text color red" }));
    await waitFor(() => expect(firstTextStyles(editor).textColor).toBe("red"));
    expect(editor.getSelectedText()).toBe("Hello world");
    expect(editor.prosemirrorState.selection.from).toBe(selection.from);
    expect(editor.prosemirrorState.selection.to).toBe(selection.to);
    expect(
      screen.getByRole("button", { name: "Text color red" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(
      screen.getByRole("button", { name: "Background color yellow" }),
    );
    await waitFor(() =>
      expect(firstTextStyles(editor).backgroundColor).toBe("yellow"),
    );
    expect(editor.getSelectedText()).toBe("Hello world");

    fireEvent.click(screen.getByRole("button", { name: "Text color default" }));
    await waitFor(() =>
      expect(firstTextStyles(editor).textColor).toBeUndefined(),
    );
    expect(editor.getSelectedText()).toBe("Hello world");
  });

  it("moves the current color feedback to the newly selected swatch", async () => {
    const editor = renderToolbar([
      { type: "paragraph", content: "Hello world" },
    ]);
    selectFirstText(editor);

    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    const red = screen.getByRole("button", { name: "Text color red" });
    const orange = screen.getByRole("button", { name: "Text color orange" });

    fireEvent.click(red);
    await waitFor(() => expect(red).toHaveAttribute("aria-pressed", "true"));
    expect(orange).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(orange);
    await waitFor(() =>
      expect(firstTextStyles(editor).textColor).toBe("orange"),
    );
    expect(orange).toHaveAttribute("aria-pressed", "true");
    expect(red).toHaveAttribute("aria-pressed", "false");
    expect(screen.getAllByText("Orange")[0]).toBeVisible();
  });

  it("moves color feedback when applying a color at a collapsed cursor", async () => {
    const editor = renderToolbar([
      { type: "paragraph", content: "Hello world" },
    ]);
    editor.setTextCursorPosition(editor.document[0]);

    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    const red = screen.getByRole("button", { name: "Text color red" });
    const orange = screen.getByRole("button", { name: "Text color orange" });

    fireEvent.click(red);
    await waitFor(() => expect(red).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(orange);
    await waitFor(() => expect(orange).toHaveAttribute("aria-pressed", "true"));
    expect(red).toHaveAttribute("aria-pressed", "false");
  });

  it("clears collapsed-cursor color feedback when the selection moves", async () => {
    const editor = renderToolbar([
      { type: "paragraph", content: "One" },
      { type: "paragraph", content: "Two" },
    ]);
    editor.setTextCursorPosition(editor.document[0]);

    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    const red = screen.getByRole("button", { name: "Text color red" });
    const defaultColor = screen.getByRole("button", {
      name: "Text color default",
    });
    fireEvent.click(red);
    await waitFor(() => expect(red).toHaveAttribute("aria-pressed", "true"));

    act(() => {
      editor.setTextCursorPosition(editor.document[1]);
    });

    await waitFor(() =>
      expect(defaultColor).toHaveAttribute("aria-pressed", "true"),
    );
    expect(red).toHaveAttribute("aria-pressed", "false");
  });

  it("updates and resets block color independently of inline color", async () => {
    const editor = renderToolbar([{ type: "paragraph", content: "Hello" }]);
    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Block Background color red" }),
    );
    await waitFor(() => {
      const props = editor.document[0].props;
      expect("backgroundColor" in props && props.backgroundColor).toBe("red");
    });
    expect(
      screen.getByRole("button", { name: "Block Background color red" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(
      screen.getByRole("button", { name: "Block Background color default" }),
    );
    await waitFor(() => {
      const props = editor.document[0].props;
      expect("backgroundColor" in props && props.backgroundColor).toBe(
        "default",
      );
    });
  });

  it("keeps keyboard focus on a color swatch", async () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    const red = screen.getByRole("button", { name: "Text color red" });
    red.focus();
    fireEvent.click(red, { detail: 0 });
    await waitFor(() => expect(red).toHaveFocus());
  });

  it("labels every text and background colour and marks the current choice", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Colors" }));
    for (const token of [
      "default",
      "gray",
      "brown",
      "red",
      "orange",
      "yellow",
      "green",
      "blue",
      "purple",
      "pink",
    ]) {
      expect(
        screen.getByRole("button", { name: `Text color ${token}` }),
      ).toBeVisible();
      expect(
        screen.getByRole("button", { name: `Background color ${token}` }),
      ).toBeVisible();
    }
    expect(
      screen.getByRole("button", { name: "Text color default" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Background color default" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
