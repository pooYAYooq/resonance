import { render, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn().mockReturnValue(new Promise(() => {})),
  useAction: () => vi.fn().mockReturnValue(new Promise(() => {})),
}));

// ProseMirror chooses its Android input path when the modules are first
// imported, so the mobile Chrome identity must be in place before the editor
// is loaded. The path deliberately ignores Enter keydowns and reads the
// browser's native paragraph split back from the DOM instead.
const desktopUserAgent = window.navigator.userAgent;
Object.defineProperty(window.navigator, "userAgent", {
  configurable: true,
  value:
    "Mozilla/5.0 (Linux; Android 10; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36",
});
const { default: PostBodyEditor } = await import("./PostBodyEditor");

const rect = {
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
  // jsdom has no layout measurements for the DOM changes and selection.
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect,
  });
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect],
  });
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect,
  });
  Object.defineProperty(HTMLElement.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect],
  });
  Object.defineProperty(document, "hasFocus", {
    configurable: true,
    value: () => true,
  });
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => document.body,
  });
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: () => [],
  });
});

afterAll(() => {
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: desktopUserAgent,
  });
});

describe("PostBodyEditor on Android Chrome", () => {
  it("reads the browser's native paragraph split from Android Chrome Enter", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <PostBodyEditor
        initialContent={{
          format: "blocknote@1",
          blocks: [{ type: "paragraph", content: "Hello world" }],
        }}
        onChange={onChange}
        onBlur={() => {}}
      />,
    );
    const editor = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    if (!editor) throw new Error("Expected BlockNote contenteditable");
    editor.focus();
    const blockContent = editor.querySelector<HTMLElement>(".bn-block-content");
    if (!blockContent) throw new Error("Expected BlockNote block content");

    // Chromium Android's IME leaves Enter to the browser, which appends a
    // sibling paragraph next to the content DOM and moves the selection into
    // it. jsdom cannot run the browser's editing command, so apply the exact
    // mutation and selection recorded from Chromium in mobile emulation.
    const secondParagraph = document.createElement("p");
    secondParagraph.className = "bn-inline-content";
    secondParagraph.appendChild(document.createElement("br"));
    blockContent.appendChild(secondParagraph);
    const range = document.createRange();
    range.setStart(secondParagraph, 0);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    await waitFor(() => {
      expect(onChange.mock.lastCall?.[0].blocks).toHaveLength(2);
    });

    const emitted = onChange.mock.lastCall?.[0];
    expect(emitted.blocks[0]).toMatchObject({
      type: "paragraph",
      content: [{ type: "text", text: "Hello world" }],
    });
    expect(emitted.blocks[1]).toMatchObject({
      type: "paragraph",
      content: [],
    });
  });
});
