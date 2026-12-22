"use client";

import { useEffect } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ThemePreferenceControl } from "@/components/web/ThemePreferenceControl";
import { signOutUser } from "@/components/web/account-actions";
import { useOptionalAuthoringExit } from "@/components/web/AuthoringExitProvider";
import { buildAuthHref, getCurrentReturnTo } from "@/lib/auth-return";

export default function SettingsRoute() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  const exit = useOptionalAuthoringExit();
  const currentUser = useQuery(
    api.users.getCurrentUser,
    !isLoading && isAuthenticated ? {} : "skip",
  );

  useEffect(() => {
    if (!exit?.isSigningOut && !isLoading && !isAuthenticated) {
      router.push(buildAuthHref("/auth/login", getCurrentReturnTo()));
    }
  }, [exit?.isSigningOut, isAuthenticated, isLoading, router]);

  function handleSignOut() {
    if (exit) exit.requestSignOut(() => signOutUser(router));
    else void signOutUser(router);
  }

  if (isLoading || !isAuthenticated || currentUser === undefined) {
    return (
      <div
        className="flex justify-center py-12"
        role="status"
        aria-label="Loading settings"
      >
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (currentUser === null) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <h1 className="type-page-title">We could not find your account</h1>
        <p className="type-body text-muted-foreground">
          Sign out and try signing in again.
        </p>
        <Button onClick={handleSignOut}>Sign Out</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-section py-page-block-lg">
      <div>
        <h1 className="type-page-title">Settings</h1>
        <p className="mt-stack-tight text-muted-foreground type-lead">
          Configure how Resonance looks and manage your account access.
        </p>
      </div>

      <Card className="surface-panel">
        <CardHeader>
          <h2 className="type-section-title">Appearance</h2>
        </CardHeader>
        <CardContent>
          <ThemePreferenceControl />
        </CardContent>
      </Card>

      <Card className="surface-panel">
        <CardHeader>
          <h2 className="type-section-title">Account</h2>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-stack">
          <div className="min-w-0">
            <p className="type-control">Signed-in account</p>
            <p className="type-supporting break-words text-muted-foreground">
              {currentUser.guestExpiresAt ? "Guest account" : currentUser.email}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="density-target"
            onClick={handleSignOut}
          >
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
