"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

interface ThemeToggleButtonProps {
  persistToServer?: boolean;
  className?: string;
  showLabel?: boolean;
}

const emptySubscribe = () => () => {};

/**
 * Accessible dark/light theme switcher button backed by ThemeProvider.
 */
export function ThemeToggleButton({
  persistToServer = false,
  className = "",
  showLabel = false,
}: ThemeToggleButtonProps) {
  const { theme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = mounted ? theme === "dark" : true;

  return (
    <button
      type="button"
      onClick={() => toggleTheme(persistToServer)}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex items-center gap-2 p-2 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer ${className}`.trim()}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="text-xs font-medium pr-1">
          {isDark ? "Light" : "Dark"}
        </span>
      )}
    </button>
  );
}
