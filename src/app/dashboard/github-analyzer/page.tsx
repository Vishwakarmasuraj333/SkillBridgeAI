import { Suspense } from "react";
import { GitHubPortfolioDashboard } from "@/components/github/GitHubPortfolioDashboard";
import { DashboardCardSkeleton } from "@/components/ui/Skeleton";

export default function GitHubAnalyzerPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-12 w-72 rounded-xl bg-secondary/70 animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <DashboardCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <GitHubPortfolioDashboard />
    </Suspense>
  );
}
