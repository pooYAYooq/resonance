import type { ReactNode } from "react";
import "flag-icons/css/flag-icons.min.css";
import { AccountPageLayout } from "../../_components/AccountPageLayout";

export default function ProfileEditLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AccountPageLayout>{children}</AccountPageLayout>;
}
