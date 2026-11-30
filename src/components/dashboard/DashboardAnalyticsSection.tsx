"use client";

import dynamic from "next/dynamic";

const DashboardAnalyticsCharts = dynamic(() => import("./DashboardAnalyticsCharts"), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="Loading analytics visualizations">
      {[1, 2].map((idx) => (
        <div key={idx} className="h-72 rounded-2xl bg-card border border-border p-5 animate-pulse space-y-4">
          <div className="h-4 w-48 bg-secondary rounded" />
          <div className="h-48 w-full bg-secondary/50 rounded-xl" />
        </div>
      ))}
    </div>
  ),
});

export default function DashboardAnalyticsSection() {
  return <DashboardAnalyticsCharts />;
}
