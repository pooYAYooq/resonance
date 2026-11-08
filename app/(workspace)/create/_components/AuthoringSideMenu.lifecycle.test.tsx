import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sideMenu: { freezeMenu: vi.fn(), unfreezeMenu: vi.fn() },
  suggestionMenu: { openSuggestionMenu: vi.fn() },
  editor: {},
}));

vi.mock("@blocknote/core/extensions", () => ({
  SideMenuExtension: "side-menu",
  SuggestionMenu: "suggestion-menu",
}));
vi.mock("@blocknote/react", () => ({
  getDefaultReactSlashMenuItems: () => [],
  SideMenu: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  SideMenuController: () => null,
  useBlockNoteEditor: () => mocks.editor,
  useExtension: (extension: string) =>
    extension === "side-menu" ? mocks.sideMenu : mocks.suggestionMenu,
  useExtensionState: () => ({ id: "block", content: [] }),
}));
vi.mock("./BlockHandleMenu", () => ({
  BlockHandleMenu: () => <button type="button">Handle</button>,
}));

import { AuthoringSideMenu } from "./AuthoringSideMenu";

describe("authoring side-menu pointer ownership", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("unfreezes when a press started in the gutter is released outside", () => {
    vi.useFakeTimers();
    render(<AuthoringSideMenu />);
    const add = screen.getByRole("button", { name: "Add block" });
    fireEvent.pointerEnter(add);
    fireEvent.pointerDown(add);
    fireEvent.pointerLeave(add);
    fireEvent.pointerUp(window);
    act(() => vi.advanceTimersByTime(250));
    expect(mocks.sideMenu.unfreezeMenu).toHaveBeenCalled();
  });

  it("releases the freeze when the side menu unmounts", () => {
    const { unmount } = render(<AuthoringSideMenu />);
    unmount();
    expect(mocks.sideMenu.unfreezeMenu).toHaveBeenCalled();
  });
});
