import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("convex/react", () => ({
  useMutation: () => vi.fn().mockReturnValue(new Promise(() => {})),
  useAction: () => vi.fn().mockReturnValue(new Promise(() => {})),
}));

import PostBodyEditor from "./PostBodyEditor";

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

const originalMatchMedia = window.matchMedia;

beforeAll(() => {
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect],
  });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect,
  });
  Object.defineProperty(Element.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect],
  });
  Object.defineProperty(Element.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect,
  });
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => document.body,
  });
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: () => [],
  });
  window.matchMedia = ((query: string) => ({
    matches:
      query.includes("max-width") ||
      query.includes("pointer: coarse") ||
      query === "(any-pointer: coarse)",
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia;
});

afterAll(() => {
  window.matchMedia = originalMatchMedia;
});

function getEditor(container: HTMLElement) {
  const editor = container.querySelector<HTMLElement>(
    '[contenteditable="true"]',
  );
  if (!editor) throw new Error("Expected BlockNote contenteditable");
  return editor;
}

describe("PostBodyEditor touch layout", () => {
  it("uses the touch writing toolbar instead of the floating controls", async () => {
    const { container } = render(
      <PostBodyEditor onChange={() => {}} onBlur={() => {}} />,
    );

    expect(
      await screen.findByRole("toolbar", { name: "Writing tools" }),
    ).toBeVisible();
    for (const name of [
      "Insert block",
      "Format text",
      "Block actions",
      "Colors",
      "Dismiss keyboard",
    ]) {
      expect(screen.getByRole("button", { name })).toBeVisible();
    }
    expect(
      screen.queryByRole("button", { name: "Open block menu" }),
    ).not.toBeInTheDocument();
    expect(container.querySelector(".bn-formatting-toolbar")).toBeNull();
    expect(getEditor(container)).toBeVisible();
  });

  it("keeps the native slash menu available on touch", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PostBodyEditor onChange={() => {}} onBlur={() => {}} />,
    );
    await screen.findByRole("toolbar", { name: "Writing tools" });
    const editor = getEditor(container);

    await user.click(editor);
    await user.type(editor, "/");

    expect(await screen.findByRole("listbox")).toBeVisible();
    expect(screen.getByText("Check List")).toBeVisible();
  });
});
