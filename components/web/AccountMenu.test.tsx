import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import {
  AuthoringExitProvider,
  useAuthoringExit,
} from "./AuthoringExitProvider";
import userEvent from "@testing-library/user-event";
import { AccountMenu } from "./AccountMenu";
import { TooltipProvider } from "@/components/ui/tooltip";

const {
  useConvexAuthState,
  useQueryState,
  signOutUserMock,
  pushMock,
  navigateMock,
  setThemeMock,
  pathnameState,
} = vi.hoisted(() => ({
  useConvexAuthState: vi.fn(),
  useQueryState: vi.fn(),
  signOutUserMock: vi.fn(),
  pushMock: vi.fn(),
  navigateMock: vi.fn(),
  setThemeMock: vi.fn(),
  pathnameState: { value: "/create" },
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", setTheme: setThemeMock }),
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => useConvexAuthState(),
  useQuery: (_query: unknown, args: unknown) => useQueryState(args),
}));

vi.mock("@/convex/_generated/api", () => ({
  api: { users: { getCurrentUser: "getCurrentUser" } },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => pathnameState.value,
}));

vi.mock("@/components/web/account-actions", () => ({
  signOutUser: signOutUserMock,
}));

const currentUser = {
  _id: "users-1",
  _creationTime: 0,
  userId: "auth-user-1",
  displayName: "Ada Lovelace",
  username: "ada",
  email: "ada@example.com",
  avatarUrl: null,
  bio: "",
  createdAt: 0,
};

function DirtyEditor() {
  const { register } = useAuthoringExit();
  useEffect(
    () =>
      register({
        getSession: () => ({
          sessionKey: "published-edit:p1",
          mode: "published-edit",
          proposal: {
            title: "Unsaved",
            body: '{"format":"blocknote@1","blocks":[]}',
            tags: [],
          },
          baseline: {
            title: "Saved",
            body: '{"format":"blocknote@1","blocks":[]}',
            tags: [],
          },
          selectedCover: false,
          pendingUploads: 0,
          failedMedia: false,
          saving: false,
          uncertain: false,
          coverRemoved: false,
        }),
        flushRecovery: () => ({ ok: true }),
        clearRecovery: () => ({ ok: true }),
        resumeRecovery: () => {},
        saveDraft: async () => ({ kind: "failed", message: "Not used" }),
        validateTarget: async () => ({ ok: true }),
        adoptTarget: () => {},
        startFresh: () => {},
        cancelUpdate: () => {},
        reconcile: async () => {},
      }),
    [register],
  );
  return null;
}

describe("AccountMenu", () => {
  it("guards sign out and restores the stable menu trigger on cancellation", async () => {
    const user = userEvent.setup();
    render(
      <AuthoringExitProvider>
        <DirtyEditor />
        <AccountMenu presentation="navbar" />
      </AuthoringExitProvider>,
    );
    const trigger = screen.getByRole("button", { name: /open user menu/i });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: /sign out/i }));
    expect(signOutUserMock).not.toHaveBeenCalled();
    expect(
      screen.getByRole("alertdialog", {
        name: "Sign out?",
      }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  beforeEach(() => {
    pathnameState.value = "/create";
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    useQueryState.mockReturnValue(currentUser);
    signOutUserMock.mockClear();
    pushMock.mockClear();
    navigateMock.mockClear();
  });

  afterEach(() => vi.clearAllMocks());

  it.each(["same page", "modified click"])(
    "restores the trigger after a %s link activation",
    async (kind) => {
      pathnameState.value = kind === "same page" ? "/u/ada" : "/blog";
      const user = userEvent.setup();
      render(<AccountMenu presentation="navbar" />);
      const trigger = screen.getByRole("button", { name: /open user menu/i });
      await user.click(trigger);
      if (kind === "modified click") await user.keyboard("{Control>}");
      await user.click(screen.getByRole("menuitem", { name: /profile/i }));
      if (kind === "modified click") await user.keyboard("{/Control}");
      await waitFor(() => expect(trigger).toHaveFocus());
    },
  );

  it("renders the shared account destinations", async () => {
    const user = userEvent.setup();
    render(<AccountMenu presentation="navbar" />);

    await user.click(screen.getByRole("button", { name: /open user menu/i }));

    expect(screen.getByRole("menuitem", { name: /profile/i })).toHaveAttribute(
      "href",
      "/u/ada",
    );
    expect(screen.getByRole("menuitem", { name: "Saved" })).toHaveAttribute(
      "href",
      "/dashboard/saved",
    );
    expect(screen.getByRole("menuitem", { name: "Liked" })).toHaveAttribute(
      "href",
      "/dashboard/liked",
    );
    expect(screen.getByRole("menuitem", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  it("uses workspace presentation and notifies the drawer on actions", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <AccountMenu presentation="workspace" onNavigateAction={navigateMock} />
      </TooltipProvider>,
    );

    expect(
      screen.getByRole("button", { name: /open workspace account menu/i }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /open workspace account menu/i }),
    );
    await user.click(screen.getByRole("menuitem", { name: /profile/i }));

    expect(navigateMock).toHaveBeenCalled();
  });

  it("keeps the workspace menu open when changing theme", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <AccountMenu presentation="workspace" />
      </TooltipProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Open workspace account menu" }),
    );
    expect(
      screen.getByRole("menuitemradio", { name: "Light" }),
    ).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(setThemeMock).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("menu")).toBeVisible();
  });

  it("keeps page scrolling unlocked while the workspace account menu is open", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <AccountMenu presentation="workspace" />
      </TooltipProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Open workspace account menu" }),
    );
    expect(screen.getByRole("menu")).toBeVisible();
    expect(document.body).not.toHaveAttribute("data-scroll-locked");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open workspace account menu" }),
    ).toHaveFocus();
  });
});
