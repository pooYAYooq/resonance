import { connection } from "next/server";
import { DashboardOverview } from "./_components/DashboardOverview";
import { parseFeaturedPostIds } from "@/lib/dashboard-featured";

export default async function DashboardOverviewRoute() {
  await connection();
  return (
    <DashboardOverview
      featuredPostIds={parseFeaturedPostIds(
        process.env.DASHBOARD_FEATURED_ARTICLES,
      )}
    />
  );
}
