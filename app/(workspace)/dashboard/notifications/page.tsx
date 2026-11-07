import type { Metadata } from "next";
import { NotificationsList } from "./_components/NotificationsList";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Likes, follows, and comments on your work.",
  robots: { index: false, follow: false },
};

export default function DashboardNotificationsRoute() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-subsection px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg">
      <header className="flex flex-col gap-stack-tight">
        <h1 className="type-page-title">Notifications</h1>
      </header>
      <NotificationsList />
    </section>
  );
}
