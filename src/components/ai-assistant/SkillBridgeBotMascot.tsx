"use client";

import { useId } from "react";

export function SkillBridgeBotMascot({
  size = 44,
  active = false,
  mood = "idle",
}: {
  size?: number;
  active?: boolean;
  mood?: "idle" | "thinking" | "error";
}) {
  const uid = useId().replace(/:/g, "");
  const isThinking = active || mood === "thinking";
  const isError = mood === "error";
  const eyeColor = isError ? "#f87171" : isThinking ? "#2dd4bf" : "#34d399";
  const antennaColor = isError ? "#f87171" : isThinking ? "#2dd4bf" : "#34d399";

  const shellGrad = `sb-shell-${uid}`;
  const visorGrad = `sb-visor-${uid}`;
  const specularGrad = `sb-spec-${uid}`;
  const collarGrad = `sb-collar-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="sb-bot-float select-none"
    >
      <defs>
        <linearGradient id={shellGrad} x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="50%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
        <radialGradient id={visorGrad} cx="50%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#122820" />
          <stop offset="100%" stopColor="#050b08" />
        </radialGradient>
        <linearGradient id={specularGrad} x1="18" y1="13" x2="46" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={collarGrad} x1="21" y1="50" x2="43" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
      </defs>

      <ellipse cx="32" cy="58.5" rx="14.5" ry="2.8" fill="#047857" fillOpacity="0.24" />

      <g className="sb-bot-head">
        {/* Precision AI signal node */}
        <line x1="32" y1="9" x2="32" y2="15" stroke="#10b981" strokeWidth="2.6" strokeLinecap="round" />
        <circle
          cx="32"
          cy="7.2"
          r={isThinking ? "3.8" : "3.2"}
          fill={antennaColor}
          stroke="#ecfdf5"
          strokeWidth="1.2"
        />

        {/* Side acoustic earpods */}
        <rect x="6.8" y="26.5" width="5.8" height="13" rx="2.9" fill="#047857" stroke="#6ee7b7" strokeOpacity="0.45" strokeWidth="0.9" />
        <rect x="51.4" y="26.5" width="5.8" height="13" rx="2.9" fill="#047857" stroke="#6ee7b7" strokeOpacity="0.45" strokeWidth="0.9" />

        {/* Sleek contoured chassis */}
        <rect
          x="11"
          y="15"
          width="42"
          height="34"
          rx="15.5"
          fill={`url(#${shellGrad})`}
          stroke="#a7f3d0"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />

        <path d="M18 19 C23 16, 41 16, 46 19 C43 22.4, 21 22.4, 18 19 Z" fill={`url(#${specularGrad})`} />

        {/* Obsidian optical visor */}
        <rect
          x="16.8"
          y="22.8"
          width="30.4"
          height="19.5"
          rx="9.75"
          fill={`url(#${visorGrad})`}
          stroke="#34d399"
          strokeOpacity="0.5"
          strokeWidth="1.1"
        />

        <path d="M20 25.2 C25 23.8, 39 23.8, 44 25.2" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.2" strokeLinecap="round" />

        <ellipse cx="25.5" cy="31.5" rx="2.6" ry={isThinking ? "3.1" : "3.5"} fill={eyeColor} className="sb-bot-eye" />
        <ellipse cx="38.5" cy="31.5" rx="2.6" ry={isThinking ? "3.1" : "3.5"} fill={eyeColor} className="sb-bot-eye" />
        <circle cx="24.7" cy="30.1" r="0.95" fill="#ecfdf5" />
        <circle cx="37.7" cy="30.1" r="0.95" fill="#ecfdf5" />

        {isError ? (
          <path d="M28 38.8 Q32 36.8 36 38.8" stroke="#fca5a5" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        ) : (
          <path
            d={isThinking ? "M26.8 37 Q32 40.8 37.2 37" : "M28 37.5 Q32 39.7 36 37.5"}
            stroke="#6ee7b7"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </g>

      {/* Collar bridge crest */}
      <rect x="21" y="50" width="22" height="5.5" rx="2.75" fill={`url(#${collarGrad})`} />
      <path d="M25.5 53.5C29 51 35 51 38.5 53.5" stroke={eyeColor} strokeWidth="1.7" strokeLinecap="round" fill="none" />
    </svg>
  );
}
