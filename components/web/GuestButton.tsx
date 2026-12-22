"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function GuestButton({
  returnTo = "/dashboard",
}: {
  returnTo?: string;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  if (process.env.NEXT_PUBLIC_GUEST_ACCESS !== "true") return null;
  async function start() {
    setPending(true);
    setFailed(false);
    try {
      const result = await authClient.signIn.anonymous();
      if (result.error) throw result.error;
      window.location.assign(returnTo);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={start}
      >
        {pending ? "Starting guest session…" : "Continue as guest"}
      </Button>
      <p className="type-supporting text-muted-foreground">
        Guest posts and comments are public. Guest data is cleared after about
        24 hours. Upload allowance: 50 MiB. Sign out to switch accounts.
      </p>
      {failed && (
        <p role="alert">Guest access is unavailable. Please try again later.</p>
      )}
    </div>
  );
}
