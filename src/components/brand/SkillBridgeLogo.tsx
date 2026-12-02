import React, { useId } from "react";

interface SkillBridgeLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function SkillBridgeMark({ className = "h-8 w-8" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `sb-bg-${uid}`;
  const strokeId = `sb-stroke-${uid}`;
  const arcAId = `sb-arc-a-${uid}`;
  const arcBId = `sb-arc-b-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F241B" />
          <stop offset="100%" stopColor="#07110D" />
        </linearGradient>
        <linearGradient id={strokeId} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.7" />
          <stop offset="50%" stopColor="#10B981" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0D9488" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={arcAId} x1="10" y1="34" x2="36" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
        <linearGradient id={arcBId} x1="14" y1="26" x2="38" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </linearGradient>
      </defs>

      {/* Precision squircle frame */}
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="12.25"
        stroke={`url(#${strokeId})`}
        strokeWidth="1.5"
      />

      {/* Base bridge foundation spans */}
      <path
        d="M11 33.5C15.5 23.5 23.5 18 35.5 15.5"
        stroke={`url(#${arcAId})`}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M12.5 34.5C21 34.5 28.5 29.5 34.5 21.5"
        stroke={`url(#${arcBId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />

      {/* Bridge structural pillars */}
      <line x1="19.5" y1="26.5" x2="19.5" y2="33.5" stroke="#10B981" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="27.5" y1="20.5" x2="27.5" y2="29.5" stroke="#2DD4BF" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />

      {/* Origin & destination neural career nodes */}
      <circle cx="11.5" cy="34" r="3.1" fill="#064E3B" stroke="#34D399" strokeWidth="1.8" />
      <circle cx="35.5" cy="15.5" r="3.4" fill="#10B981" stroke="#ECFDF5" strokeWidth="1.5" />

      {/* Intelligence apex star */}
      <path
        d="M36 9.2L37 11.7L39.5 12.7L37 13.7L36 16.2L35 13.7L32.5 12.7L35 11.7Z"
        fill="#A7F3D0"
        fillOpacity="0.9"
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
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <SkillBridgeMark className={`${iconSize} shrink-0 drop-shadow-sm`} />
      <span className="flex flex-col leading-none">
        <span className={`font-bold tracking-tight text-foreground ${textSize}`}>
          SkillBridge<span className="text-primary">AI</span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-muted-foreground mt-1">
            Career Intelligence
          </span>
        )}
      </span>
    </span>
  );
}
