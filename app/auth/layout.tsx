import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PageEntry } from "@/components/web/PageEntry";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background px-4 sm:px-6">
      <div className="flex py-4 short:py-2">
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft />
            Back to Home
          </Link>
        </Button>
      </div>
      <main className="flex flex-1 items-center justify-center pb-8 short:pb-4">
        <div className="w-full max-w-md">
          <PageEntry>{children}</PageEntry>
        </div>
      </main>
    </div>
  );
}
