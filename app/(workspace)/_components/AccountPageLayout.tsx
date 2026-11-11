import type { ReactNode } from "react";

export function AccountPageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-page-gutter md:px-page-gutter-md lg:px-page-gutter-lg">
      {children}
    </div>
  );
}
