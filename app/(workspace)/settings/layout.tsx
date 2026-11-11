import type { ReactNode } from "react";
import { AccountPageLayout } from "../_components/AccountPageLayout";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <AccountPageLayout>{children}</AccountPageLayout>;
}
