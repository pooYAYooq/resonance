/**
 * Component tests for the navbar.
 *
 * Verifies the unauthenticated state shows Sign up + Login links, and
 * the authenticated state shows the avatar dropdown trigger.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Navbar } from "./Navbar";

const {
  useConvexAuthState,
  pathnameState,
  useQueryState,
  signOutMock,
  toastSuccessMock,
  pushMock,
} = vi.hoisted(() => ({
  useConvexAuthState: vi.fn(),
  pathnameState: vi.fn(),
  useQueryState: vi.fn(),
  signOutMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  pushMock: vi.fn(),
}));

let currentQueryValue: unknown = undefined;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => pathnameState(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: toastSuccessMock,
    error: vi.fn(),
  },
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => useConvexAuthState(),
  useQuery: (_query: unknown, args: unknown) => useQueryState(args),
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    users: {
      getCurrentUser: "getCurrentUser",
    },
    feed: {
      getFeed: "getFeed",
    },
  },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signOut: (...args: unknown[]) => signOutMock(...args),
  },
}));

vi.mock("./NotificationBell", () => ({
  NotificationBell: () => <button type="button">Notifications</button>,
}));

const currentUser = {
  _id: "users-1",
  _creationTime: 0,
  userId: "auth-user-1",
  displayName: "Ada Lovelace",
  username: "ada",
  email: "ada@example.com",
  avatarUrl: "https://example.com/ada.png",
  bio: "",
  createdAt: 0,
};

describe("Navbar", () => {
  beforeEach(() => {
    pathnameState.mockReturnValue("/");
    useConvexAuthState.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
    });
    useQueryState.mockImplementation(() => currentQueryValue);
    currentQueryValue = undefined;
    signOutMock.mockClear();
    toastSuccessMock.mockClear();
    pushMock.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("shows Sign up and Login links when not authenticated", () => {
    render(<Navbar />);

    expect(screen.getByRole("link", { name: /sign up/i })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
    expect(screen.getByRole("link", { name: "Log In" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
    expect(screen.getByRole("navigation")).toHaveClass(
      "min-h-[65px]",
      "md:min-h-[57px]",
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "RESONANCE" }),
    ).toHaveClass("text-xl", "md:text-2xl");
  });

  it("identifies only the current navigation page", () => {
    pathnameState.mockReturnValue("/blog");
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("places the active indicator without animating when the navbar mounts", () => {
    pathnameState.mockReturnValue("/blog");
    const { container } = render(<Navbar />);
    const indicator = container.querySelector<HTMLElement>(
      "[data-site-nav-indicator]",
    );
    expect(indicator).not.toBeNull();
    expect(indicator).not.toHaveAttribute("data-ready", "true");
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("moves the current-page indicator when a navigation click is released", () => {
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "Blog" ? 70 : 0;
      });
    const width = vi
      .spyOn(HTMLElement.prototype, "offsetWidth", "get")
      .mockReturnValue(55);
    try {
      const { container, rerender } = render(<Navbar />);
      const indicator = container.querySelector<HTMLElement>(
        "[data-site-nav-indicator]",
      );
      expect(indicator).not.toBeNull();
      expect(indicator).toHaveStyle({
        transform: "translateX(0px)",
        width: "55px",
      });
      const blog = screen.getByRole("link", { name: "Blog" });
      fireEvent.mouseDown(blog);
      expect(indicator).toHaveStyle({ transform: "translateX(0px)" });
      fireEvent.click(blog, { button: 0 });
      expect(indicator).toHaveStyle({ transform: "translateX(70px)" });
      pathnameState.mockReturnValue("/blog");
      rerender(<Navbar />);
      expect(blog).toHaveAttribute("aria-current", "page");
      expect(indicator).toHaveStyle({ transform: "translateX(70px)" });
    } finally {
      left.mockRestore();
      width.mockRestore();
    }
  });

  it("keeps the destination hover line until the indicator arrives", () => {
    const { container, rerender } = render(<Navbar />);
    const blog = screen.getByRole("link", { name: "Blog" });
    const indicator = container.querySelector<HTMLElement>(
      "[data-site-nav-indicator]",
    );
    fireEvent.click(blog, { button: 0 });
    fireEvent.mouseLeave(blog);
    pathnameState.mockReturnValue("/blog");
    rerender(<Navbar />);
    expect(blog).toHaveAttribute("aria-current", "page");
    expect(blog).toHaveAttribute("data-nav-hover-hold");
    fireEvent.transitionEnd(indicator!, { propertyName: "transform" });
    expect(blog).not.toHaveAttribute("data-nav-hover-hold");
  });

  it("clears the held line if the transition is interrupted", () => {
    vi.useFakeTimers();
    try {
      render(<Navbar />);
      const blog = screen.getByRole("link", { name: "Blog" });
      fireEvent.click(blog, { button: 0 });
      expect(blog).toHaveAttribute("data-nav-hover-hold");
      vi.advanceTimersByTime(500);
      expect(blog).not.toHaveAttribute("data-nav-hover-hold");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not hold a line when reduced motion is enabled", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      render(<Navbar />);
      const blog = screen.getByRole("link", { name: "Blog" });
      fireEvent.click(blog, { button: 0 });
      expect(blog).not.toHaveAttribute("data-nav-hover-hold");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not move back if the navbar resizes while navigation is pending", () => {
    let onResize = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          onResize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "Blog" ? 70 : 0;
      });
    try {
      const { container } = render(<Navbar />);
      const indicator = container.querySelector<HTMLElement>(
        "[data-site-nav-indicator]",
      );
      fireEvent.click(screen.getByRole("link", { name: "Blog" }), {
        button: 0,
      });
      onResize();
      expect(indicator).toHaveStyle({ transform: "translateX(70px)" });
    } finally {
      left.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("moves the indicator back if the current page is chosen while navigation is pending", () => {
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "Blog" ? 70 : 0;
      });
    try {
      const { container } = render(<Navbar />);
      const indicator = container.querySelector<HTMLElement>(
        "[data-site-nav-indicator]",
      );
      const blog = screen.getByRole("link", { name: "Blog" });
      const home = screen.getByRole("link", { name: "Home" });
      fireEvent.click(blog, { button: 0 });
      expect(blog).toHaveAttribute("data-nav-hover-hold");
      fireEvent.click(home, { button: 0 });
      expect(indicator).toHaveStyle({ transform: "translateX(0px)" });
      expect(blog).not.toHaveAttribute("data-nav-hover-hold");
    } finally {
      left.mockRestore();
    }
  });

  it("keeps the indicator on the current page when navigation is prevented", () => {
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "Blog" ? 70 : 0;
      });
    const preventNavigation = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("click", preventNavigation, true);
    try {
      const { container } = render(<Navbar />);
      const indicator = container.querySelector<HTMLElement>(
        "[data-site-nav-indicator]",
      );
      fireEvent.click(screen.getByRole("link", { name: "Blog" }), {
        button: 0,
      });
      expect(indicator).toHaveStyle({ transform: "translateX(0px)" });
    } finally {
      document.removeEventListener("click", preventNavigation, true);
      left.mockRestore();
    }
  });

  it("does not move the indicator when opening a link in a new tab", () => {
    const left = vi
      .spyOn(HTMLElement.prototype, "offsetLeft", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === "Blog" ? 70 : 0;
      });
    try {
      const { container } = render(<Navbar />);
      const indicator = container.querySelector<HTMLElement>(
        "[data-site-nav-indicator]",
      );
      fireEvent.click(screen.getByRole("link", { name: "Blog" }), {
        button: 0,
        ctrlKey: true,
      });
      expect(indicator).toHaveStyle({ transform: "translateX(0px)" });
    } finally {
      left.mockRestore();
    }
  });

  it("marks Home as current on the signed-out home page", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Blog" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("renders the signed-in Dashboard action outside the animated tab cluster", () => {
    pathnameState.mockReturnValue("/blog");
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    currentQueryValue = currentUser;
    const { container } = render(<Navbar />);

    const dashboard = screen.getByRole("link", { name: "Dashboard" });
    expect(dashboard).toHaveAttribute("href", "/dashboard");
    expect(dashboard).not.toHaveClass("site-nav-link");
    expect(container.querySelector("[data-site-nav-indicator]")).toBeNull();
    expect(screen.queryByRole("link", { name: "Blog" })).toBeNull();
  });

  it("does not show auth buttons while auth is loading", () => {
    useConvexAuthState.mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
    });
    render(<Navbar />);

    expect(screen.queryByRole("link", { name: /sign up/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /login/i })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /open navigation menu/i }),
    ).toBeNull();
    expect(screen.getByTestId("navbar-loading-menu-placeholder")).toHaveClass(
      "size-[44px]",
      "md:hidden",
    );
    expect(useQueryState).not.toHaveBeenCalled();
  });

  it("skips the private current-user query when authentication is anonymous", () => {
    render(<Navbar />);

    expect(useQueryState).not.toHaveBeenCalled();
  });

  it("shows the avatar dropdown trigger when authenticated with a current user", () => {
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    expect(useQueryState).toHaveBeenLastCalledWith({});

    expect(
      screen.getByRole("button", { name: /open user menu/i }),
    ).toBeInTheDocument();
  });

  it("links the authenticated public logo to the public home", () => {
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    expect(screen.getByRole("link", { name: "RESONANCE" })).toHaveAttribute(
      "href",
      "/blog",
    );
  });

  it("links the workspace logo to the dashboard", () => {
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar surface="workspace" />);

    expect(screen.getByRole("link", { name: "RESONANCE" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.queryByRole("link", { name: "Blog" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Dashboard" })).toBeNull();
  });

  it("renders the avatar with the current user's initials in the trigger", () => {
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    // jsdom does not load network images, so the avatar renders its
    // fallback (initials) instead of an <img>. The trigger button still
    // owns the avatar by aria-label.
    const trigger = screen.getByRole("button", { name: /open user menu/i });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent("AD");
  });

  it("opens the menu and shows profile, Saved, Liked, settings, and sign out items", async () => {
    const user = userEvent.setup();
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    await user.click(screen.getByRole("button", { name: /open user menu/i }));

    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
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
    expect(screen.getByRole("menuitem", { name: /settings/i })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(
      screen.getByRole("menuitem", { name: /sign out/i }),
    ).toBeInTheDocument();
  });

  it("does not restore focus to the avatar when the menu is dismissed", async () => {
    const user = userEvent.setup();
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(
      <>
        <Navbar />
        <button type="button">Page content</button>
      </>,
    );

    const trigger = screen.getByRole("button", { name: /open user menu/i });
    await user.click(trigger);
    fireEvent.pointerDown(document.body);

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(trigger).not.toHaveFocus();
  });

  it("restores focus to the avatar when the menu is dismissed with Escape", async () => {
    const user = userEvent.setup();
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    const trigger = screen.getByRole("button", { name: /open user menu/i });
    await user.click(trigger);
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();
  });

  it("shows the Dashboard action and notifications when authenticated", () => {
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.queryByRole("link", { name: "Blog" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Notifications" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Feed" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Write a Post" })).toBeNull();
  });

  it("calls authClient.signOut and shows a toast on logout click", async () => {
    const user = userEvent.setup();
    signOutMock.mockImplementation(({ fetchOptions }) => {
      fetchOptions.onSuccess();
    });
    currentQueryValue = currentUser;
    useConvexAuthState.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
    });
    render(<Navbar />);

    await user.click(screen.getByRole("button", { name: /open user menu/i }));
    await user.click(screen.getByRole("menuitem", { name: /sign out/i }));

    expect(signOutMock).toHaveBeenCalled();
    expect(toastSuccessMock).toHaveBeenCalledWith("Logged out successfully!");
    expect(pushMock).toHaveBeenCalledWith("/");
  });
});
