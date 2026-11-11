import type { ReactNode } from "react";
import "flag-icons/css/flag-icons.min.css";
import { SiteContent } from "@/components/web/SiteShell";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteContent footer="compact">{children}</SiteContent>;
}
