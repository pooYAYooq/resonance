import type { ReactNode } from "react";
import { SiteShell } from "@/components/web/SiteShell";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
