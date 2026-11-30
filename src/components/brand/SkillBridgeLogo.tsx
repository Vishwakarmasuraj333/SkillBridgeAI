import React from "react";

interface SkillBridgeLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function SkillBridgeMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />
      <path
        d="M10 28L17.5 20.5L23 24.5L30 12.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 12.5H30V17.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="28" r="2.6" fill="var(--background)" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.5" cy="20.5" r="2.6" fill="var(--background)" stroke="currentColor" strokeWidth="2" />
      <circle cx="23" cy="24.5" r="2.6" fill="var(--background)" stroke="currentColor" strokeWidth="2" />
      <circle cx="30" cy="12.5" r="2.8" fill="currentColor" />
    </svg>
  );
}

export function SkillBridgeLogo({
  size = "md",
  showSubtitle = false,
  className = "",
}: SkillBridgeLogoProps) {
  const iconSize = size === "sm" ? "h-6 w-6" : size === "lg" ? "h-9 w-9" : "h-7 w-7";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <SkillBridgeMark className={`${iconSize} text-primary shrink-0`} />
      <span className="flex flex-col leading-none">
        <span className={`font-bold tracking-tight text-foreground ${textSize}`}>
          SkillBridge<span className="text-primary">AI</span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">
            Career Intelligence
          </span>
        )}
      </span>
    </span>
  );
}
