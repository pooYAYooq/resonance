import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AuthoringExitProvider,
  useAuthoringExit,
} from "@/components/web/AuthoringExitProvider";
import WorkspaceLayout from "./layout";
import Settings from "./settings/page";
import Profile from "./profile/edit/page";
import SettingsLayout from "./settings/layout";
import ProfileLayout from "./profile/edit/layout";

const { auth, push, query } = vi.hoisted(() => ({
  auth: vi.fn(),
  push: vi.fn(),
  query: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => window.location.pathname,
}));
vi.mock("convex/react", () => ({
  useConvexAuth: () => auth(),
  useQuery: (...args: unknown[]) => query(...args),
}));
vi.mock("@/convex/_generated/api", () => ({
  api: {
    users: { getCurrentUser: "user" },
    profiles: { getEditorProfile: "profile" },
  },
}));
vi.mock("./_components/WorkspaceSidebar", () => ({
  WorkspaceSidebar: () => <aside>Workspace sidebar</aside>,
}));
vi.mock("@/components/web/Navbar", () => ({
  Navbar: () => <nav>Mobile navigation</nav>,
}));
vi.mock("./profile/edit/_components/ProfileIdentityForm", () => ({
  ProfileIdentityForm: () => <p>Private profile details</p>,
}));
vi.mock("./profile/edit/_components/SelectedWorkEditor", () => ({
  SelectedWorkEditor: () => null,
}));
vi.mock("./profile/edit/_components/UsernameEditor", () => ({
  UsernameEditor: () => null,
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "system", setTheme: vi.fn() }),
}));

let finish: (value: { ok: boolean }) => void;
function SignOut() {
  const { requestSignOut } = useAuthoringExit();
  return (
    <button
      onClick={() =>
        requestSignOut(
          () =>
            new Promise((resolve) => {
              finish = (result) => {
                if (result.ok) push("/");
                resolve(result);
              };
            }),
        )
      }
    >
      Start sign out
    </button>
  );
}
const cases = [
  {
    path: "/settings?tab=account#sign-out",
    target: "/auth/login?returnTo=%2Fsettings%3Ftab%3Daccount%23sign-out",
    Page: Settings,
    Layout: SettingsLayout,
    privateText: "ada@example.com",
  },
  {
    path: "/profile/edit?section=profile#bio",
    target: "/auth/login?returnTo=%2Fprofile%2Fedit%3Fsection%3Dprofile%23bio",
    Page: Profile,
    Layout: ProfileLayout,
    privateText: "Private profile details",
  },
];

describe.each(cases)(
  "workspace account page $path",
  ({ path, target, Page, Layout, privateText }) => {
    beforeEach(() => {
      window.history.replaceState({}, "", path);
      push.mockReset();
      auth.mockReturnValue({ isAuthenticated: true, isLoading: false });
      query.mockImplementation((name: string) =>
        name === "user"
          ? { email: "ada@example.com" }
          : {
              userId: "1",
              username: "ada",
              identity: {},
              newUsernameClaim: {},
              selectedPostIds: [],
              selectedPosts: [],
            },
      );
    });
    const view = () => (
      <AuthoringExitProvider>
        <SignOut />
        <WorkspaceLayout>
          <Layout>
            <Page />
          </Layout>
        </WorkspaceLayout>
      </AuthoringExitProvider>
    );
    it("hides private content while auth resolves and redirects once with the complete destination", async () => {
      auth.mockReturnValue({ isAuthenticated: false, isLoading: true });
      const { rerender } = render(view());
      expect(screen.queryByText(privateText)).not.toBeInTheDocument();
      expect(push).not.toHaveBeenCalled();
      auth.mockReturnValue({ isAuthenticated: false, isLoading: false });
      rerender(view());
      await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith(target));
    });
    it("keeps private content hidden and never redirects to login during sign-out", async () => {
      const user = userEvent.setup();
      const { rerender } = render(view());
      expect(screen.getByText(privateText)).toBeVisible();
      expect(
        screen.getByText(privateText).closest(".px-page-gutter"),
      ).toHaveClass("md:px-page-gutter-md", "lg:px-page-gutter-lg");
      await user.click(screen.getByRole("button", { name: "Start sign out" }));
      await user.click(screen.getByRole("button", { name: "Sign out" }));
      expect(screen.getByText(privateText)).not.toBeVisible();
      auth.mockReturnValue({ isAuthenticated: false, isLoading: false });
      rerender(view());
      expect(push).not.toHaveBeenCalled();
      expect(screen.queryByText(privateText)).not.toBeInTheDocument();
      await act(async () => finish({ ok: true }));
      expect(push).toHaveBeenCalledExactlyOnceWith("/");
    });
  },
);
