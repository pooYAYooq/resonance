/**
 * Sticky site navigation bar.
 *
 * Client Component ("use client") because it uses `useConvexAuth`,
 * `useRouter`, and auth callbacks. The navbar is `sticky top-0` so it
 * remains visible while scrolling. A `bg-background` is required to
 * prevent page content from showing through. Content is constrained to
 * `max-w-7xl` to align with the page footer grid.
 *
 * Two surfaces share this bar:
 * - `public` is the reading surface. Visitors get Home and Blog tabs;
 *   signed-in readers get a Dashboard action, and the brand opens the public
 *   Blog.
 * - `workspace` is the mobile top bar for the authenticated workspace. It
 *   renders no public desktop links; the drawer owns workspace navigation.
 *
 * When authenticated, the user's avatar opens the shared account menu. The
 * unauthenticated state shows Sign up + Login links as before.
 */
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type TransitionEvent,
} from "react";
import { LayoutDashboard } from "lucide-react";
import { Button } from "../ui/button";
import { ThemeToggle } from "./theme-toggle";
import { useConvexAuth } from "convex/react";
import { NotificationBell } from "./NotificationBell";
import { MobileNavMenu } from "./MobileNavMenu";
import { AccountMenu } from "./AccountMenu";

export type NavbarSurface = "public" | "workspace";

export function Navbar({
  surface = "public",
}: {
  /** Which navigation surface owns this bar. */
  surface?: NavbarSurface;
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const pathname = usePathname();
  const isWorkspace = surface === "workspace";
  const brandHref = isWorkspace
    ? "/dashboard"
    : isAuthenticated
      ? "/blog"
      : "/";
  const linksRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const pendingPathRef = useRef<string | null>(null);
  const heldLinkRef = useRef<HTMLAnchorElement | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPathRef = useRef(pathname);

  function positionIndicator(link: HTMLElement | null) {
    const indicator = indicatorRef.current;
    if (!indicator) return;
    if (!link) {
      indicator.style.opacity = "0";
      return;
    }
    indicator.style.width = `${link.offsetWidth}px`;
    indicator.style.transform = `translateX(${link.offsetLeft}px)`;
    indicator.style.opacity = "1";
  }

  function clearHeldLine() {
    heldLinkRef.current?.removeAttribute("data-nav-hover-hold");
    heldLinkRef.current = null;
    if (holdTimerRef.current !== null) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
  }

  function handleIndicatorTransitionEnd(
    event: TransitionEvent<HTMLSpanElement>,
  ) {
    if (
      event.target === event.currentTarget &&
      event.propertyName === "transform"
    ) {
      clearHeldLine();
    }
  }

  useEffect(() => {
    const timer = holdTimerRef;
    const heldLink = heldLinkRef;
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      heldLink.current?.removeAttribute("data-nav-hover-hold");
    };
  }, []);

  function handleNavClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    const href = event.currentTarget.getAttribute("href");
    if (!href || (href === pathname && !pendingPathRef.current)) return;
    pendingPathRef.current = href === pathname ? null : href;
    clearHeldLine();
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      heldLinkRef.current = event.currentTarget;
      heldLinkRef.current.setAttribute("data-nav-hover-hold", "");
      // A fallback clears the hold if a transition is interrupted or suppressed.
      holdTimerRef.current = setTimeout(clearHeldLine, 500);
    }
    const indicator = indicatorRef.current;
    if (indicator) {
      indicator.dataset.ready = "true";
      // Commit the transition style before changing its destination.
      void indicator.offsetWidth;
    }
    positionIndicator(event.currentTarget);
  }

  useLayoutEffect(() => {
    if (lastPathRef.current !== pathname) {
      pendingPathRef.current = null;
      lastPathRef.current = pathname;
    }
    const update = () => {
      const links = linksRef.current;
      const pending = pendingPathRef.current;
      const target = pending
        ? Array.from(
            links?.querySelectorAll<HTMLElement>(".site-nav-link") ?? [],
          ).find((link) => link.getAttribute("href") === pending)
        : links?.querySelector<HTMLElement>(
            '.site-nav-link[aria-current="page"]',
          );
      positionIndicator(target ?? null);
    };
    update();
    window.addEventListener("resize", update);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (linksRef.current) observer?.observe(linksRef.current);
    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [pathname, isAuthenticated, isLoading]);

  return (
    <nav className="surface-chrome sticky top-0 z-50 min-h-[65px] w-full border-b border-border bg-background md:min-h-[57px]">
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-4 md:px-6 lg:px-8 flex items-center justify-between py-2.5">
        {/* Logo */}
        <div className="flex items-center gap-4 md:gap-8">
          <Link className="density-navbar-action" href={brandHref}>
            <h1 className="text-xl font-extrabold md:text-2xl">RESONANCE</h1>
          </Link>

          {/* Public reading tabs. The animated indicator never crosses into
              the workspace, so signed-in navigation uses a separate action. */}
          {!isWorkspace && !isAuthenticated && (
            <div
              ref={linksRef}
              className="relative hidden items-center gap-2 md:flex"
            >
              {!isLoading && (
                <>
                  <Link
                    className="site-nav-link"
                    onClick={handleNavClick}
                    href="/"
                    aria-current={pathname === "/" ? "page" : undefined}
                  >
                    Home
                  </Link>
                  <Link
                    className="site-nav-link"
                    onClick={handleNavClick}
                    href="/blog"
                    aria-current={pathname === "/blog" ? "page" : undefined}
                  >
                    Blog
                  </Link>
                </>
              )}
              <span
                ref={indicatorRef}
                className="site-nav-indicator"
                onTransitionEnd={handleIndicatorTransitionEnd}
                data-site-nav-indicator
                aria-hidden="true"
              />
            </div>
          )}
          {!isWorkspace && isAuthenticated && !isLoading && (
            <Button asChild variant="ghost" className="max-md:hidden">
              <Link href="/dashboard">
                <LayoutDashboard className="size-4" aria-hidden="true" />
                Dashboard
              </Link>
            </Button>
          )}
        </div>

        {/* Auth Buttons */}
        <div className="flex items-center gap-1 sm:gap-2">
          {!isLoading && isAuthenticated && (
            <>
              <div className="hidden items-center md:flex">
                <ThemeToggle />
              </div>
              <NotificationBell />
            </>
          )}
          {isLoading ? (
            <div
              data-testid="navbar-loading-menu-placeholder"
              aria-hidden="true"
              className="size-[44px] shrink-0 md:hidden"
            />
          ) : (
            <MobileNavMenu
              isAuthenticated={isAuthenticated}
              surface={surface}
            />
          )}
          <div className="hidden items-center gap-2 md:flex">
            {isLoading ? null : isAuthenticated ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-6 border-l border-border/70"
                />
                <AccountMenu presentation="navbar" />
              </>
            ) : (
              <>
                <Button asChild className="density-navbar-action">
                  <Link href="/auth/sign-up">Sign Up</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="density-navbar-action"
                >
                  <Link href="/auth/login">Log In</Link>
                </Button>
              </>
            )}
            {(!isAuthenticated || isLoading) && <ThemeToggle />}
          </div>
        </div>
      </div>
    </nav>
  );
}
