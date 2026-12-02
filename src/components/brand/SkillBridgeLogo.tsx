import React, { useId } from "react";

interface SkillBridgeLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
  animated?: boolean;
}

export function SkillBridgeMark({
  className = "h-8 w-8",
  animated = true,
}: {
  className?: string;
  animated?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const bgId = `sb-bg-${uid}`;
  const glowId = `sb-glow-${uid}`;
  const strokeId = `sb-stroke-${uid}`;
  const sGradId = `sb-s-${uid}`;
  const bGradId = `sb-b-${uid}`;
  const bridgeId = `sb-bridge-${uid}`;
  const sheenId = `sb-sheen-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${animated ? "sb-logo-mark" : ""} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="3" x2="44" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#122B20" />
          <stop offset="55%" stopColor="#0A1A13" />
          <stop offset="100%" stopColor="#050D09" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
          <stop offset="65%" stopColor="#0D9488" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#050D09" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={strokeId} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#10B981" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={sGradId} x1="11" y1="14" x2="21" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={bGradId} x1="25" y1="15" x2="37" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#99F6E4" />
          <stop offset="55%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={bridgeId} x1="11" y1="38" x2="37" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#A7F3D0" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="50%" stopColor="#ECFDF5" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`sb-clip-${uid}`}>
          <rect x="2" y="2" width="44" height="44" rx="13" />
        </clipPath>
      </defs>

      {/* Precision squircle frame */}
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${glowId})`} />

      {/* Top inner specular rim */}
      <path
        d="M14 3.5H34"
        stroke="#A7F3D0"
        strokeOpacity="0.32"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Hover sheen sweep clipped inside squircle */}
      <g clipPath={`url(#sb-clip-${uid})`}>
        <rect
          x="-28"
          y="-10"
          width="104"
          height="68"
          fill={`url(#${sheenId})`}
          className={animated ? "sb-logo-sheen" : undefined}
        />
      </g>

      {/* Border frame */}
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="12.25"
        stroke={`url(#${strokeId})`}
        strokeWidth="1.5"
      />

      {/* Geometric "S" monogram */}
      <path
        d="M20.4 16.9C20.4 14.3 12.1 14.1 11.9 18.4C11.7 22.7 20.7 23.1 20.5 28.4C20.3 33.1 11.9 33.3 11.3 30.1"
        stroke={`url(#${sGradId})`}
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Architectural "B" monogram */}
      <path
        d="M25.2 15.2V32.4M25.2 15.2H30.8C34.2 15.2 35.6 17.0 35.6 19.3C35.6 21.7 33.9 23.5 30.6 23.5H25.2M25.2 23.5H31.3C35.0 23.5 36.5 25.5 36.5 28.0C36.5 30.8 34.7 32.4 31.1 32.4H25.2"
        stroke={`url(#${bGradId})`}
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* SkillBridge neural span connecting S & B */}
      <path
        d="M12.5 37.8C19.5 34.6 28.5 34.6 35.5 37.8"
        stroke={`url(#${bridgeId})`}
        strokeWidth="1.6"
        strokeLinecap="round"
        className={animated ? "sb-logo-bridge" : undefined}
      />
      <circle cx="12.3" cy="37.8" r="1.4" fill="#34D399" />
      <circle cx="35.7" cy="37.8" r="1.4" fill="#2DD4BF" />

      {/* Intelligence apex spark */}
      <path
        d="M37.8 8.2L38.6 10.2L40.6 11.0L38.6 11.8L37.8 13.8L37.0 11.8L35.0 11.0L37.0 10.2Z"
        fill="#A7F3D0"
        fillOpacity="0.95"
        className={animated ? "sb-logo-spark" : undefined}
      />
    </svg>
  );
}

export function SkillBridgeLogo({
  size = "md",
  showSubtitle = false,
  className = "",
  animated = true,
}: SkillBridgeLogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${
        animated ? "sb-logo-interactive group/logo" : ""
      } ${className}`}
    >
      <SkillBridgeMark className={`${iconSize} shrink-0 drop-shadow-sm`} animated={animated} />
      <span className="flex flex-col leading-none">
        <span className={`font-bold tracking-tight text-foreground ${textSize} ${animated ? "sb-logo-wordmark" : ""}`}>
          SkillBridge
          <span className="text-primary sb-logo-ai-accent">AI</span>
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
