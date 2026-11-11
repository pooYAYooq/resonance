import type { ReactNode } from "react";
import { SiteContent } from "@/components/web/SiteShell";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <SiteContent footer="marketing">{children}</SiteContent>;
}
