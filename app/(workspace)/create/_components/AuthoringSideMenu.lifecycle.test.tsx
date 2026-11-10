import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sideMenu: {
    freezeMenu: vi.fn(() => {
      mocks.sideMenu.menuFrozen = true;
    }),
    unfreezeMenu: vi.fn(() => {
      mocks.sideMenu.menuFrozen = false;
    }),
    menuFrozen: false,
  },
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
    mocks.sideMenu.menuFrozen = false;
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

  it("does not release a freeze during StrictMode's mount check", () => {
    render(
      <StrictMode>
        <AuthoringSideMenu />
      </StrictMode>,
    );
    expect(mocks.sideMenu.unfreezeMenu).not.toHaveBeenCalled();
  });

  it("releases the freeze when the side menu unmounts", () => {
    const { unmount } = render(<AuthoringSideMenu />);
    fireEvent.pointerEnter(screen.getByRole("button", { name: "Add block" }));
    expect(mocks.sideMenu.menuFrozen).toBe(true);
    unmount();
    expect(mocks.sideMenu.unfreezeMenu).toHaveBeenCalled();
    expect(mocks.sideMenu.menuFrozen).toBe(false);
  });
});
