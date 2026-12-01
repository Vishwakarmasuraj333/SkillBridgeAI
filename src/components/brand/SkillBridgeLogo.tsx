import React from "react";

interface SkillBridgeLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function SkillBridgeMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`sb-logo-mark transition-transform duration-300 group-hover:scale-105 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sb-logo-bg" x1="2" y1="2" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
          <stop offset="55%" stopColor="#14b8a6" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="sb-logo-stroke" x1="6" y1="34" x2="38" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="40"
        height="40"
        rx="12"
        fill="url(#sb-logo-bg)"
        stroke="url(#sb-logo-stroke)"
        strokeWidth="1.6"
      />

      {/* Bridge Arch connecting current skills to target career */}
      <path
        d="M9 30C14 20 26 20 35 13"
        stroke="url(#sb-logo-stroke)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M9 30H35"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="2.5 2.5"
      />

      {/* Ascending AI Trajectory Pillars */}
      <path
        d="M14 30V24.5M22 30V20.5M30 30V16.5"
        stroke="url(#sb-logo-stroke)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Skill Nodes & AI Spark */}
      <circle cx="9" cy="30" r="2.6" fill="var(--background)" stroke="#10b981" strokeWidth="2.1" />
      <circle cx="22" cy="20.5" r="2.5" fill="var(--background)" stroke="#14b8a6" strokeWidth="2.1" />
      <circle cx="35" cy="13" r="3" fill="#06b6d4" />
      <path
        d="M35 8.5L35.7 10.3L37.5 11L35.7 11.7L35 13.5L34.3 11.7L32.5 11L34.3 10.3L35 8.5Z"
        fill="#34d399"
      />
    </svg>
  );
}

export function SkillBridgeLogo({
  size = "md",
  showSubtitle = false,
  className = "",
}: SkillBridgeLogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className={`sb-logo-group group relative inline-flex items-center gap-2.5 select-none rounded-xl px-1 py-0.5 transition-all duration-300 ${className}`}>
      <span className="relative inline-flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-emerald-500/0 via-teal-400/0 to-cyan-400/0 blur-md transition-all duration-300 group-hover:from-emerald-500/35 group-hover:via-teal-400/30 group-hover:to-cyan-400/35"
        />
        <SkillBridgeMark className={`${iconSize} relative text-primary shrink-0`} />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold tracking-tight text-foreground transition-colors duration-200 ${textSize}`}>
          SkillBridge
          <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 bg-clip-text text-transparent ml-0.5">
            AI
          </span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] font-semibold tracking-wider uppercase text-muted-foreground mt-0.5 group-hover:text-primary transition-colors">
            Career Intelligence
          </span>
        )}
      </span>
    </span>
  );
}
