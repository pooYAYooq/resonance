import Link from "next/link";

export function AccountUnavailable() {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="type-section-title">We could not find your account</p>
      <p className="type-body text-muted-foreground">
        Sign out and try signing in again.
      </p>
      <Link
        href="/settings"
        className="type-control underline underline-offset-4"
      >
        Account recovery
      </Link>
    </div>
  );
}
