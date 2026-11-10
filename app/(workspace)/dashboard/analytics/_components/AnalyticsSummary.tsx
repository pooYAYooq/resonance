"use client";

import { WorkspaceLoading } from "@/app/(workspace)/_components/WorkspaceLoading";

import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import { FollowerGrowthChart } from "./FollowerGrowthChart";

export function AnalyticsSummary() {
  const [asOf, setAsOf] = useState(() => Date.now());

  useEffect(() => {
    // Calculate milliseconds until next UTC midnight
    const now = Date.now();
    const nextMidnight = new Date(now);
    nextMidnight.setUTCHours(24, 0, 0, 0);
    const msUntilMidnight = nextMidnight.getTime() - now;

    const timer = setTimeout(() => {
      setAsOf(Date.now());
    }, msUntilMidnight);

    return () => clearTimeout(timer);
  }, [asOf]);

  const summary = useQuery(api.analytics.getSummary, { asOf });

  if (summary === undefined) {
    return (
      <section
        aria-labelledby="analytics-title"
        className="flex flex-col gap-4"
      >
        <h2 id="analytics-title" className="type-section-title">
          Analytics
        </h2>
        <WorkspaceLoading label="Loading analytics" variant="metrics" />
      </section>
    );
  }

  if (!summary) return null;

  const followerGrowth = summary.followerGrowthDays.reduce(
    (total, day) => total + day.gainedCount,
    0,
  );

  return (
    <section aria-labelledby="analytics-title" className="flex flex-col gap-4">
      <h2 id="analytics-title" className="type-section-title">
        Analytics
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="surface-panel">
          <CardHeader>
            <CardTitle>Unique Readers</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {summary.views}
          </CardContent>
        </Card>
        <Card className="surface-panel">
          <CardHeader>
            <CardTitle>Likes Received</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {summary.likes}
          </CardContent>
        </Card>
        <Card className="surface-panel">
          <CardHeader>
            <CardTitle>Current Followers</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {summary.followerCount}
          </CardContent>
        </Card>
        <Card className="surface-panel">
          <CardHeader>
            <CardTitle>New Followers (30 days)</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            {followerGrowth}
          </CardContent>
        </Card>
      </div>
      <FollowerGrowthChart points={summary.followerGrowthDays} />
    </section>
  );
}
