import { AnalyticsSummary } from "./_components/AnalyticsSummary";

export default function DashboardAnalyticsRoute() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col px-page-gutter py-page-block sm:px-page-gutter-md sm:py-page-block-md lg:px-page-gutter-lg lg:py-page-block-lg">
      <AnalyticsSummary />
    </div>
  );
}
