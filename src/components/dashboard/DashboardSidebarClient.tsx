"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  LogOut,
  User as UserIcon,
  LayoutDashboard,
  Upload,
  BarChart3,
  GitCompare,
  FileCode,
  GraduationCap,
  History,
  Settings,
  Sun,
  Moon,
  FileText,
  GitBranch,
  Award,
  Compass,
  FlaskConical,
  FileSpreadsheet,
  Bell,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MessageSquareText,
  ShieldCheck,
  FileSearch,
  UserCheck,
  Target,
} from "lucide-react";
import LogoutConfirmModal from "./LogoutConfirmModal";
import { SkillBridgeLogo, SkillBridgeMark } from "@/components/brand/SkillBridgeLogo";
import { useTheme } from "@/components/theme/ThemeProvider";

interface NavItem {
  name: string;
  href: string;
  icon: string;
}

interface User {
  id: string;
  email: string;
  name: string;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  assistant: MessageSquareText,
  documents: FileSearch,
  upload: Upload,
  analysis: BarChart3,
  builder: FileText,
  match: GitCompare,
  cover: FileCode,
  interview: GraduationCap,
  github: GitBranch,
  careerProfile: UserCheck,
  skillGap: Target,
  skills: Award,
  roadmap: Compass,
  ml: FlaskConical,
  reports: FileSpreadsheet,
  history: History,
  billing: CreditCard,
  settings: Settings,
  admin: ShieldCheck,
};

export default function DashboardSidebarClient({
  navItems,
  user,
  unreadNotifications = 0,
  children,
}: {
  navItems: NavItem[];
  user: User;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Failed to sign out from the server.");
    }
    window.location.assign("/login");
  };

  const segments = pathname.split("/").filter(Boolean);

  return (
    <div className="flex w-full h-full text-foreground transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col bg-card border-r border-border h-full justify-between transition-all duration-200 ${
          collapsed ? "md:w-20" : "md:w-64"
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          <div
            className={`h-16 flex items-center border-b border-border shrink-0 ${
              collapsed ? "justify-center px-2 gap-1" : "justify-between px-4"
            }`}
          >
            <Link href="/dashboard" className="flex items-center rounded-xl shrink-0">
              {collapsed ? (
                <SkillBridgeMark className="h-8 w-8 text-primary" />
              ) : (
                <SkillBridgeLogo size="md" showSubtitle />
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer shrink-0"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav aria-label="Dashboard navigation" className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const Icon = iconMap[item.icon] || LayoutDashboard;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  title={collapsed ? item.name : undefined}
                  className={`sb-nav-item flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                      : "text-foreground/80 hover:text-foreground hover:bg-secondary/80"
                  } ${collapsed ? "justify-center" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border bg-secondary/35 p-3 space-y-2.5 shrink-0">
          {!collapsed && (
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-border bg-card">
              <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0">
                <UserIcon className="h-4 w-4" />
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-foreground truncate">{user.name}</p>
                <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            title="Sign Out"
            className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold rounded-xl border border-border text-foreground/85 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30 transition-all cursor-pointer bg-card"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-background/80 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 bg-card border-r border-border h-full flex flex-col justify-between p-5 shadow-2xl overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation drawer"
              className="absolute top-4 right-4 p-2 rounded-lg text-muted-foreground hover:text-foreground border border-border cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-6">
              <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                <SkillBridgeLogo size="md" />
              </Link>
              <nav aria-label="Mobile dashboard navigation" className="space-y-1">
                {navItems.map((item) => {
                  const Icon = iconMap[item.icon] || LayoutDashboard;
                  const isActive =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`sb-nav-item flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl ${
                        isActive
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "text-foreground/80 hover:text-foreground hover:bg-secondary/80"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-border pt-4 mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => toggleTheme(true)}
                className="flex items-center justify-between w-full px-3 py-2 text-xs font-semibold rounded-xl border border-border bg-background cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {theme === "dark" ? (
                    <Moon className="h-4 w-4 text-primary" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-500" />
                  )}
                  <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowLogoutModal(true);
                }}
                className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold rounded-xl border border-border text-destructive hover:bg-destructive/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-background">
        {/* Top Workspace Header */}
        <header className="flex items-center justify-between px-4 sm:px-8 h-16 border-b border-border bg-card/70 backdrop-blur-sm shrink-0 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground border border-border cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="md:hidden shrink-0" aria-label="SkillBridge AI Dashboard">
              <SkillBridgeMark className="h-7 w-7" />
            </Link>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
              {segments.map((seg, idx) => {
                const href = "/" + segments.slice(0, idx + 1).join("/");
                const isCuid = /^c[a-z0-9]{18,}$/i.test(seg);
                const parentSeg = idx > 0 ? segments[idx - 1] : "";
                const label = isCuid
                  ? parentSeg === "assistant"
                    ? "Conversation"
                    : parentSeg === "github-analyzer"
                    ? "Repository Report"
                    : parentSeg === "resume-builder"
                    ? "Document Editor"
                    : "Details"
                  : seg.replace(/-/g, " ");
                const isLast = idx === segments.length - 1;
                return (
                  <span key={href} className="inline-flex items-center gap-1.5 capitalize truncate">
                    {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
                    {isLast ? (
                      <span className="font-semibold text-foreground truncate">{label}</span>
                    ) : (
                      <Link href={href} className="hover:text-foreground">
                        {label}
                      </Link>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleTheme(true)}
              title={
                theme === "dark"
                  ? "Dark mode active — switch to Light mode"
                  : "Light mode active — switch to Dark mode"
              }
              aria-label={
                theme === "dark"
                  ? "Dark mode active, switch to light mode"
                  : "Light mode active, switch to dark mode"
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <Moon className="h-4 w-4 text-primary shrink-0" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500 shrink-0" />
              )}
              <span className="hidden sm:inline">{theme === "dark" ? "Dark" : "Light"}</span>
            </button>
            <Link
              href="/dashboard/resume-upload"
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-sm ${
                pathname === "/dashboard/resume-upload"
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "bg-primary text-primary-foreground hover:opacity-95"
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Upload Resume</span>
            </Link>
            <Link
              href="/dashboard/notifications"
              aria-label="Notifications"
              className="relative p-2 rounded-xl border border-border bg-card hover:bg-secondary transition-colors"
            >
              <Bell className="h-4 w-4 text-foreground/80" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <Link
              href="/dashboard/settings/profile"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold"
            >
              <UserIcon className="h-3.5 w-3.5 text-primary" />
              <span className="max-w-[130px] truncate">{user.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 sm:p-8 lg:p-10">{children}</main>
      </div>

      <LogoutConfirmModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
