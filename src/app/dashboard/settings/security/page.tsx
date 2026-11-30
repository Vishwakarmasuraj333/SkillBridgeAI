"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, KeyRound, Trash2, AlertCircle, CheckCircle2, Loader2, Download } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";

export default function SettingsSecurityPage() {
  const router = useRouter();
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [userEmail, setUserEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setUserEmail(d.user.email || "");
        if (d.linkedProviders) setLinkedProviders(d.linkedProviders);
      })
      .catch(() => null);
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password update failed.");
      setSuccess(data.message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setError("");
    try {
      const res = await fetch("/api/user/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Account deletion failed.");
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 text-foreground max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          <span>Account Security</span>
        </h1>
        <Link href="/dashboard/settings" className="text-xs font-semibold text-primary hover:underline">
          ← Back to Settings
        </Link>
      </div>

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

      <div className="p-6 rounded-2xl bg-card border border-border space-y-2">
        <h2 className="font-bold text-sm">Connected Sign-In Methods</h2>
        <p className="text-xs text-muted-foreground">
          Email/Password: Enabled ({userEmail || "loaded"}) • Linked OAuth Providers:{" "}
          {linkedProviders.length > 0 ? linkedProviders.join(", ") : "None linked"}
        </p>
      </div>

      <form onSubmit={handlePasswordChange} className="p-6 rounded-2xl bg-card border border-border space-y-4">
        <h2 className="font-bold text-base flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <span>Change Password</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <PasswordInput
            autoComplete="current-password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
          />
          <PasswordInput
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={savingPassword}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Update Password</span>
        </button>
      </form>

      <div className="p-6 rounded-2xl bg-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-bold text-sm">Export Personal Data Archive</h2>
          <p className="text-xs text-muted-foreground">
            Download a JSON copy of your profile, resumes, ATS/match analyses, job applications, interview sessions, GitHub scans, roadmaps, and chat history.
          </p>
        </div>
        <a
          href="/api/user/export"
          className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold shrink-0 transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Download My Data (JSON)</span>
        </a>
      </div>

      <form onSubmit={handleDeleteAccount} className="p-6 rounded-2xl bg-destructive/5 border border-destructive/30 space-y-4">
        <h2 className="font-bold text-base text-destructive flex items-center gap-2">
          <Trash2 className="h-4 w-4" />
          <span>Delete Account Permanently</span>
        </h2>
        <p className="text-xs text-muted-foreground">
          This permanently deletes your account, resumes, analyses, GitHub scans, and roadmaps. Type your email ({userEmail}) to confirm.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            required
            placeholder={userEmail || "Enter your email"}
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            className="flex-1 h-10 px-3.5 rounded-xl border border-destructive/30 bg-background text-sm"
          />
          <button
            type="submit"
            disabled={deleting}
            className="px-5 h-10 rounded-xl bg-destructive text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Account"}
          </button>
        </div>
      </form>
    </div>
  );
}
