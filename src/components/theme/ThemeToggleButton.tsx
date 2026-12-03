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
      aria-label={
        isDark
          ? "Dark mode active, switch to light mode"
          : "Light mode active, switch to dark mode"
      }
      title={
        isDark
          ? "Dark mode active — switch to Light mode"
          : "Light mode active — switch to Dark mode"
      }
      className={`inline-flex items-center gap-2 p-2 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer ${className}`.trim()}
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="text-xs font-medium pr-1">
          {isDark ? "Dark" : "Light"}
        </span>
      )}
    </button>
  );
}
