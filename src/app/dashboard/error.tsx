"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function DashboardError({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard segment error:", error);
  }, [error]);

  const handleRetry = () => {
    if (unstable_retry) unstable_retry();
    else if (reset) reset();
  };

  return (
    <div className="p-8 rounded-2xl bg-card border border-border max-w-lg mx-auto my-12 text-center space-y-4">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h2 className="text-xl font-bold">Unable to load dashboard section</h2>
      <p className="text-sm text-muted-foreground">
        Verify your database connection and environment configuration, then retry.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <button
          onClick={handleRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </button>
        <Link
          href="/dashboard/settings"
          className="px-4 py-2 text-sm font-semibold rounded-xl border border-border hover:bg-secondary"
        >
          Check Settings
        </Link>
      </div>
    </div>
  );
}
