import type { ReactNode } from "react";
import { PageEntry } from "@/components/web/PageEntry";
import { WorkspaceShell } from "./_components/WorkspaceShell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell>
      <PageEntry className="flex flex-1 flex-col">{children}</PageEntry>
    </WorkspaceShell>
  );
}
