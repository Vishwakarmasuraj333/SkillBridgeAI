"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/notifications");
        const data = (await res.json()) as { notifications?: NotificationItem[] };
        if (active && res.ok) setItems(data.notifications || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const markAll = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const markOne = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  return (
    <div className="space-y-6 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Bell className="h-7 w-7 text-primary" />
            <span>Notifications</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Workspace alerts and onboarding messages stored in your account.
          </p>
        </div>
        <button
          type="button"
          onClick={markAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer"
        >
          <CheckCheck className="h-4 w-4 text-primary" />
          <span>Mark All Read</span>
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading notifications...</p>
      ) : items.length === 0 ? (
        <div className="p-10 rounded-2xl bg-card border border-border text-center text-sm text-muted-foreground">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-5 rounded-2xl border flex flex-wrap items-start justify-between gap-4 ${
                n.isRead ? "bg-card border-border" : "bg-primary/5 border-primary/30"
              }`}
            >
              <div className="space-y-1">
                <p className="font-semibold text-sm">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.message}</p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {n.link && (
                  <Link href={n.link} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markOne(n.id)}
                    className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
