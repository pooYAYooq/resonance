/**
 * Route tests for the Edit Profile page.
 *
 * Verifies auth gating, private-query skipping, resolved-null recovery, and
 * that the page wires `getEditorProfile` into the conflict-aware identity form
 * without navigating away on save.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SettingsRoute from "./page";

const {
  pushMock,
  toastSuccessMock,
  toastErrorMock,
  updateIdentityMock,
  updateSelectionMock,
  loadMoreMock,
  useConvexAuthState,
  queryArgsMock,
} = vi.hoisted(() => ({
  pushMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastErrorMock: vi.fn(),
  updateIdentityMock: vi.fn(),
  updateSelectionMock: vi.fn(),
  loadMoreMock: vi.fn(),
  useConvexAuthState: vi.fn(),
  queryArgsMock: vi.fn(),
}));

let currentQueryValue: unknown = undefined;
let unavailablePostIds = new Set<string>();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
  },
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => useConvexAuthState(),
  useQuery: (query: unknown, args: unknown) => {
    if (query === "getOwnSelectionAvailability") {
      if (args === "skip") return undefined;
      const ids = (args as { postIds: string[] }).postIds;
      // Existence is independent of the saved selection: a post the author is
      // adding right now is published even though it is not saved yet.
      return ids.filter((id) => !unavailablePostIds.has(id));
    }
    if (query === "checkUsernameAvailability") {
      return args === "skip" ? undefined : { status: "current" };
    }
    return queryArgsMock(args);
  },
  useConvex: () => ({}),
  useAction: () => vi.fn(),
  useMutation: (mutation: unknown) =>
    mutation === "updateSelection" ? updateSelectionMock : updateIdentityMock,
  usePaginatedQuery: () => ({
    results: [],
    status: "Exhausted",
    loadMore: loadMoreMock,
    isLoading: false,
  }),
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    avatarUpload: { upload: "upload" },
    profiles: {
      getEditorProfile: "getEditorProfile",
      updateIdentity: "updateIdentity",
      updateSelection: "updateSelection",
      getOwnSelectionAvailability: "getOwnSelectionAvailability",
      listOwnPublishedPosts: "listOwnPublishedPosts",
    },
    usernames: {
      claimUsername: "claimUsername",
      checkUsernameAvailability: "checkUsernameAvailability",
    },
  },
}));

const editorProfile = {
  userId: "auth-user-1",
  username: "pooya",
  usernameRevision: 0,
  newUsernameClaim: { allowed: true, retryAfterMs: 0 },
  email: "ada@example.com",
  avatarUrl: "https://example.com/ada.png",
  identity: {
    displayName: "Ada Lovelace",
    bio: "Initial bio.",
    countryCode: "GB",
    socialProfiles: { instagram: "https://instagram.com/ada" },
    joinDateDisplay: "calendar",
  },
  joinedAt: Date.UTC(2020, 0, 15),
  identityRevision: 0,
  selectionRevision: 0,
  selectedPostIds: [],
  selectedPosts: [],
};

describe("EditProfileRoute", () => {
  beforeEach(() => {
    pushMock.mockClear();
    toastSuccessMock.mockClear();
    toastErrorMock.mockClear();
    updateIdentityMock.mockClear();
    updateSelectionMock.mockClear();
    loadMoreMock.mockClear();
    currentQueryValue = editorProfile;
    unavailablePostIds = new Set();
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    queryArgsMock.mockImplementation(() => currentQueryValue);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to /auth/login with returnTo when not authenticated", async () => {
    useConvexAuthState.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
    });
    window.history.replaceState({}, "", "/profile/edit?section=profile#bio");
    render(<SettingsRoute />);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(
        "/auth/login?returnTo=%2Fprofile%2Fedit%3Fsection%3Dprofile%23bio",
      );
    });
  });

  it("does not redirect while auth is loading and skips the private query", () => {
    useConvexAuthState.mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
    });
    render(<SettingsRoute />);

    expect(pushMock).not.toHaveBeenCalled();
    expect(queryArgsMock).toHaveBeenLastCalledWith("skip");
  });

  it("exposes a loading status while the profile is resolving", () => {
    currentQueryValue = undefined;
    render(<SettingsRoute />);
    expect(
      screen.getByRole("status", { name: "Loading profile" }),
    ).toBeInTheDocument();
  });

  it("skips the private editor query when anonymous", () => {
    useConvexAuthState.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
    });
    render(<SettingsRoute />);

    expect(queryArgsMock).toHaveBeenLastCalledWith("skip");
  });

  it("renders the identity form from the editor profile", () => {
    render(<SettingsRoute />);

    expect(queryArgsMock).toHaveBeenLastCalledWith({});
    expect(screen.getByLabelText(/display name/i)).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText(/bio/i)).toHaveValue("Initial bio.");
    expect(screen.getByLabelText("Country")).toHaveTextContent(
      "United Kingdom",
    );
    expect(screen.getByRole("textbox", { name: "Instagram" })).toBeVisible();
  });

  it("links the back-to-profile action to the owner's public page", () => {
    render(<SettingsRoute />);

    const link = screen.getByRole("link", { name: /back to profile/i });
    expect(link).toHaveAttribute("href", "/u/pooya");
    expect(link).toHaveTextContent("Back to profile");
  });

  it("shows a read-only guest username and keeps profile editing available", () => {
    currentQueryValue = { ...editorProfile, isGuest: true };
    render(<SettingsRoute />);
    expect(
      screen.getByRole("region", { name: "Username settings" }),
    ).toHaveTextContent("@pooya");
    expect(screen.getByText(/only registered accounts/i)).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Username" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Instagram" })).toBeVisible();
  });

  it("falls back to settings when the owner has no username", () => {
    currentQueryValue = { ...editorProfile, username: null };
    render(<SettingsRoute />);

    const link = screen.getByRole("link", { name: /back to settings/i });
    expect(link).toHaveAttribute("href", "/settings");
    expect(link).toHaveTextContent("Back to settings");
  });

  it("shows recovery when the authenticated user has no profile record", () => {
    currentQueryValue = null;
    render(<SettingsRoute />);

    expect(
      screen.getByText(/could not find your profile/i),
    ).toBeInTheDocument();
  });

  it("resets the form when the authenticated account changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SettingsRoute />);

    await user.type(screen.getByLabelText(/display name/i), " dirty");
    expect(screen.getByLabelText(/display name/i)).toHaveValue(
      "Ada Lovelace dirty",
    );

    currentQueryValue = {
      ...editorProfile,
      userId: "auth-user-2",
      identity: { ...editorProfile.identity, displayName: "Grace Hopper" },
    };
    rerender(<SettingsRoute />);

    expect(screen.getByLabelText(/display name/i)).toHaveValue("Grace Hopper");
  });

  it("mounts the selected-work editor from the editor profile", () => {
    render(<SettingsRoute />);

    expect(screen.getByText(/0 of 9 selected/i)).toBeInTheDocument();
    const saveButton = screen.getByRole("button", { name: "Save" });
    expect(saveButton).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.queryByRole("button", { name: /save profile details/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /save selected work/i }),
    ).not.toBeInTheDocument();
  });

  it("saves changed profile details and selected work from the header button", async () => {
    const user = userEvent.setup();
    updateIdentityMock.mockResolvedValue({ kind: "saved", revision: 1 });
    updateSelectionMock.mockResolvedValue({ kind: "saved", revision: 1 });
    currentQueryValue = {
      ...editorProfile,
      selectedPostIds: ["posts_alpha"],
      selectedPosts: [
        { postId: "posts_alpha", title: "Alpha", imageUrl: null, likeCount: 0 },
      ],
    };
    render(<SettingsRoute />);

    const saveButton = screen.getByRole("button", { name: "Save" });
    expect(saveButton).toHaveAttribute("aria-disabled", "true");

    await user.type(screen.getByLabelText(/display name/i), "!");
    await user.click(screen.getByRole("button", { name: /remove alpha/i }));
    expect(saveButton).toBeEnabled();
    expect(saveButton.closest("header")).not.toBeNull();

    await user.click(saveButton);

    await waitFor(() => {
      expect(updateIdentityMock).toHaveBeenCalledWith({
        expectedRevision: 0,
        identity: {
          displayName: "Ada Lovelace!",
          bio: "Initial bio.",
          countryCode: "GB",
          socialProfiles: { instagram: "https://instagram.com/ada" },
          joinDateDisplay: "calendar",
        },
      });
      expect(updateSelectionMock).toHaveBeenCalledWith({
        expectedRevision: 0,
        postIds: [],
      });
    });

    await waitFor(() =>
      expect(saveButton).toHaveAttribute("aria-disabled", "true"),
    );
  });

  it("keeps selected work intact when an identity save fails", async () => {
    const user = userEvent.setup();
    currentQueryValue = {
      ...editorProfile,
      selectedPostIds: ["posts_alpha"],
      selectedPosts: [
        { postId: "posts_alpha", title: "Alpha", imageUrl: null, likeCount: 0 },
      ],
    };
    updateIdentityMock.mockRejectedValue(new Error("Boom"));
    render(<SettingsRoute />);

    await user.type(screen.getByLabelText(/display name/i), "!");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(
        screen.getByText(/failed to save your profile/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /remove alpha/i }),
    ).toBeInTheDocument();
    expect(updateSelectionMock).not.toHaveBeenCalled();
  });

  it("ignores a late identity save response after the account switches", async () => {
    const user = userEvent.setup();
    let resolveSave: (value: {
      kind: "saved";
      revision: number;
    }) => void = () => {};
    updateIdentityMock.mockImplementation(
      () => new Promise((resolve) => (resolveSave = resolve)),
    );
    const { rerender } = render(<SettingsRoute />);

    await user.type(screen.getByLabelText(/bio/i), " dirty");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(updateIdentityMock).toHaveBeenCalledTimes(1);

    currentQueryValue = {
      ...editorProfile,
      userId: "auth-user-2",
      identity: { ...editorProfile.identity, displayName: "Grace Hopper" },
    };
    rerender(<SettingsRoute />);

    await act(async () => {
      resolveSave({ kind: "saved", revision: 1 });
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/display name/i)).toHaveValue(
        "Grace Hopper",
      );
    });
  });

  it("does not focus the new account's field after a previous account's save rejects", async () => {
    const user = userEvent.setup();
    let rejectSave!: (error: unknown) => void;
    updateIdentityMock.mockImplementation(
      () => new Promise((_, reject) => (rejectSave = reject)),
    );
    const { rerender } = render(<SettingsRoute />);
    await user.type(screen.getByLabelText("Bio"), " dirty");
    await user.click(screen.getByRole("button", { name: "Save" }));
    currentQueryValue = { ...editorProfile, userId: "auth-user-2" };
    rerender(<SettingsRoute />);
    screen.getByLabelText("Username").focus();
    await act(async () =>
      rejectSave({ data: { field: "bio", message: "Rejected old save" } }),
    );
    expect(screen.getByLabelText("Username")).toHaveFocus();
  });

  it("does not navigate away after a successful identity save", async () => {
    const user = userEvent.setup();
    updateIdentityMock.mockResolvedValue({ kind: "saved", revision: 1 });
    render(<SettingsRoute />);

    await user.type(screen.getByLabelText(/bio/i), " dirty");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(toastSuccessMock).toHaveBeenCalledWith("Profile updated");
    });
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("keeps keyboard Save focus through pending and successful submission", async () => {
    const user = userEvent.setup();
    let resolveSave!: (value: { kind: "saved"; revision: number }) => void;
    updateIdentityMock.mockImplementation(
      () => new Promise((resolve) => (resolveSave = resolve)),
    );
    render(<SettingsRoute />);
    await user.type(screen.getByLabelText(/bio/i), " changed");
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    await user.keyboard("{Enter}");
    expect(save).toHaveFocus();
    expect(save).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Enter} ");
    expect(updateIdentityMock).toHaveBeenCalledTimes(1);
    await act(async () => resolveSave({ kind: "saved", revision: 1 }));
    expect(save).toHaveFocus();
    expect(save).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Enter}");
    expect(updateIdentityMock).toHaveBeenCalledTimes(1);
  });
});
