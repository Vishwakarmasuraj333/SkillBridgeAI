import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="p-10 rounded-2xl border border-dashed border-border bg-card text-center flex flex-col items-center justify-center space-y-4">
      <div className="p-4 rounded-2xl bg-primary/10 text-primary">{icon}</div>
      <div className="space-y-1.5 max-w-md">
        <h3 className="text-lg font-bold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:opacity-95 transition-all"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
