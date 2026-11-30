import React from "react";

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-secondary/80 ${className}`}
    />
  );
}

export function DashboardCardSkeleton() {
  return (
    <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-16" />
      <Skeleton className="h-3 w-32" />
    </div>
  );
}
