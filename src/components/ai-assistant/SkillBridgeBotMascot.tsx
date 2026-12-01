"use client";

export function SkillBridgeBotMascot({
  size = 44,
  active = false,
}: {
  size?: number;
  active?: boolean;
}) {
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
        <linearGradient id="sb-shell-grad" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="sb-visor-grad" x1="18" y1="22" x2="46" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f1f18" />
          <stop offset="100%" stopColor="#07100c" />
        </linearGradient>
        <linearGradient id="sb-specular" x1="20" y1="12" x2="42" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft grounded base shadow */}
      <ellipse cx="32" cy="58" rx="14" ry="3" fill="#047857" fillOpacity="0.22" />

      <g className="sb-bot-head">
        {/* Antenna stem & signal node */}
        <line x1="32" y1="8" x2="32" y2="15" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="7" r="3.4" fill={active ? "#2dd4bf" : "#34d399"} stroke="#ffffff" strokeWidth="1.2" />

        {/* Ear pods */}
        <rect x="7" y="27" width="6" height="12" rx="3" fill="#059669" />
        <rect x="51" y="27" width="6" height="12" rx="3" fill="#059669" />

        {/* 3D-inspired rounded robot head */}
        <rect x="11" y="15" width="42" height="34" rx="15" fill="url(#sb-shell-grad)" stroke="#a7f3d0" strokeOpacity="0.45" strokeWidth="1.2" />

        {/* Top shell highlight */}
        <path d="M18 19 C23 16, 41 16, 46 19 C43 23, 21 23, 18 19 Z" fill="url(#sb-specular)" />

        {/* Dark glass visor */}
        <rect x="17" y="23" width="30" height="19" rx="9.5" fill="url(#sb-visor-grad)" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1" />

        {/* Animated blinking eyes */}
        <ellipse cx="25.5" cy="31.5" rx="2.6" ry="3.4" fill="#34d399" className="sb-bot-eye" />
        <ellipse cx="38.5" cy="31.5" rx="2.6" ry="3.4" fill="#34d399" className="sb-bot-eye" />
        <circle cx="24.8" cy="30.2" r="0.9" fill="#ecfdf5" />
        <circle cx="37.8" cy="30.2" r="0.9" fill="#ecfdf5" />

        {/* Subtle friendly smile arc */}
        <path
          d={active ? "M27 37.2 Q32 40.5 37 37.2" : "M28 37.5 Q32 39.6 36 37.5"}
          stroke="#6ee7b7"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Compact shoulder collar */}
      <rect x="21" y="50" width="22" height="5.5" rx="2.75" fill="#065f46" />
      <rect x="27" y="51.8" width="10" height="2" rx="1" fill="#34d399" />
    </svg>
  );
}
