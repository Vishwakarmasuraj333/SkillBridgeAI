"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User, Save, Loader2, CheckCircle2, AlertCircle, Sun, Moon } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

export default function SettingsProfilePage() {
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [bio, setBio] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setName(d.user.name || "");
          setEmail(d.user.email || "");
          setTargetRole(d.user.targetRole || "");
          setBio(d.user.bio || "");
          setEmailNotifications(d.user.emailNotifications ?? true);
          if (d.user.themePreference === "light" || d.user.themePreference === "dark") {
            setTheme(d.user.themePreference, false);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [setTheme]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          targetRole,
          bio,
          emailNotifications,
          themePreference: theme,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save profile.");
      setSuccess("Profile and workspace preferences saved to database.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-foreground max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <User className="h-6 w-6 text-primary" />
            <span>Profile &amp; Preferences</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            All profile updates, theme preferences, and notification settings persist in MySQL.
          </p>
        </div>
        <div className="flex gap-2 text-xs font-semibold">
          <Link href="/dashboard/settings/security" className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary">Security</Link>
          <Link href="/dashboard/settings/integrations" className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary">Integrations</Link>
          <Link href="/dashboard/settings/usage" className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary">Usage</Link>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading profile...</p>
      ) : (
        <form onSubmit={handleSave} className="p-6 rounded-2xl bg-card border border-border space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-500 flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="text-xs font-semibold text-muted-foreground">Full Name</label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-email" className="text-xs font-semibold text-muted-foreground">Email (Read-only)</label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={email}
                className="w-full h-11 px-3.5 rounded-xl border border-border bg-secondary/40 text-sm text-muted-foreground"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-role" className="text-xs font-semibold text-muted-foreground">Target Career Role</label>
            <input
              id="prof-role"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Full Stack Software Developer"
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-bio" className="text-xs font-semibold text-muted-foreground">Career Summary / Bio</label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-muted-foreground block">Workspace Theme</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme("dark", true)}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
                  theme === "dark" ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                <Moon className="h-4 w-4 text-primary" />
                <span>Dark Theme</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("light", true)}
                className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
                  theme === "light" ? "border-primary bg-primary/10" : "border-border"
                }`}
              >
                <Sun className="h-4 w-4 text-amber-500" />
                <span>Light Theme</span>
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="rounded border-input"
            />
            <span>Receive workspace activity &amp; security notifications</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saving ? "Saving..." : "Save Preferences"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
