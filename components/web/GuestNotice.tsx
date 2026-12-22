"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

import { useContext, useState, type ReactNode } from "react";
import { useOptionalAuthoringExit } from "./AuthoringExitProvider";
import { Button } from "@/components/ui/button";

import { GuestContext } from "./guest-session";
export function GuestSessionBoundary({ children }: { children: ReactNode }) {
  const state = useContext(GuestContext);
  const exit = useOptionalAuthoringExit();
  if (state !== "ended" || exit?.isSigningOut) return children;
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="type-page-title">Your guest session has ended</h1>
      <p>
        This temporary account is no longer available. You can start a new guest
        session or sign in.
      </p>
      <Button asChild>
        <a href="/auth/login">Continue to login</a>
      </Button>
    </main>
  );
}

export function GuestNotice({ children }: { children?: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const user = useQuery(
    api.users.getCurrentUser,
    !isLoading && isAuthenticated ? {} : "skip",
  );
  // Keep the last confirmed identity while the query is loading. A null
  // viewer after server-side revocation can precede the auth token refresh.
  const [wasGuest, setWasGuest] = useState(false);
  if (isAuthenticated && user && wasGuest !== Boolean(user.guestExpiresAt))
    setWasGuest(Boolean(user.guestExpiresAt));
  const signedOut = !isLoading && !isAuthenticated;
  if (signedOut && wasGuest) setWasGuest(false);
  const ended = wasGuest && isAuthenticated && user === null;
  const expiry = user?.guestExpiresAt ? new Date(user.guestExpiresAt) : null;
  const guest =
    Boolean(expiry) || (user === undefined && wasGuest && !signedOut);
  return (
    <GuestContext.Provider value={ended ? "ended" : guest ? "guest" : "other"}>
      {expiry && (
        <aside
          aria-label="Guest account"
          className="bg-muted px-3 py-1 text-center type-supporting text-muted-foreground"
        >
          <strong className="text-foreground">Guest account</strong> · Automatic
          cleanup after{" "}
          <time dateTime={expiry.toISOString()}>
            {expiry.toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </time>
        </aside>
      )}
      {children}
    </GuestContext.Provider>
  );
}
