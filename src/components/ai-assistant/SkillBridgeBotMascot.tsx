"use client";

export function SkillBridgeBotMascot({
  size = 44,
  active = false,
  mood = "idle",
}: {
  size?: number;
  active?: boolean;
  mood?: "idle" | "thinking" | "error";
}) {
  const isThinking = active || mood === "thinking";
  const isError = mood === "error";
  const eyeColor = isError ? "#f87171" : isThinking ? "#2dd4bf" : "#34d399";
  const antennaColor = isError ? "#f87171" : isThinking ? "#2dd4bf" : "#34d399";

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
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="45%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <radialGradient id="sb-visor-grad" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#162b22" />
          <stop offset="100%" stopColor="#060d0a" />
        </radialGradient>
        <linearGradient id="sb-specular" x1="18" y1="12" x2="46" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sb-collar-grad" x1="21" y1="50" x2="43" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
      </defs>

      {/* Soft grounded base shadow */}
      <ellipse cx="32" cy="58.5" rx="14.5" ry="2.8" fill="#047857" fillOpacity="0.22" />

      <g className="sb-bot-head">
        {/* Antenna stem & signal node */}
        <line x1="32" y1="8.5" x2="32" y2="15" stroke="#059669" strokeWidth="2.8" strokeLinecap="round" />
        <circle
          cx="32"
          cy="7.2"
          r={isThinking ? "3.8" : "3.3"}
          fill={antennaColor}
          stroke="#ffffff"
          strokeWidth="1.2"
        />

        {/* Side audio pods */}
        <rect x="6.8" y="26.5" width="6.2" height="13" rx="3.1" fill="#059669" stroke="#a7f3d0" strokeOpacity="0.35" strokeWidth="0.8" />
        <rect x="51" y="26.5" width="6.2" height="13" rx="3.1" fill="#059669" stroke="#a7f3d0" strokeOpacity="0.35" strokeWidth="0.8" />

        {/* 3D-inspired rounded robot head */}
        <rect
          x="11"
          y="15"
          width="42"
          height="34"
          rx="15.5"
          fill="url(#sb-shell-grad)"
          stroke="#a7f3d0"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />

        {/* Top shell specular reflection */}
        <path d="M18 19 C23 16, 41 16, 46 19 C43 22.8, 21 22.8, 18 19 Z" fill="url(#sb-specular)" />

        {/* Dark glass visor */}
        <rect
          x="16.8"
          y="22.8"
          width="30.4"
          height="19.5"
          rx="9.75"
          fill="url(#sb-visor-grad)"
          stroke="#34d399"
          strokeOpacity="0.45"
          strokeWidth="1"
        />

        {/* Subtle visor glass sheen */}
        <path d="M20 25.2 C25 23.8, 39 23.8, 44 25.2" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.2" strokeLinecap="round" />

        {/* Expressive animated blinking eyes */}
        <ellipse cx="25.5" cy="31.5" rx="2.7" ry={isThinking ? "3.1" : "3.5"} fill={eyeColor} className="sb-bot-eye" />
        <ellipse cx="38.5" cy="31.5" rx="2.7" ry={isThinking ? "3.1" : "3.5"} fill={eyeColor} className="sb-bot-eye" />
        <circle cx="24.7" cy="30.1" r="0.95" fill="#ecfdf5" />
        <circle cx="37.7" cy="30.1" r="0.95" fill="#ecfdf5" />

        {/* Friendly mouth expression */}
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

      {/* Compact shoulder collar & bridge core */}
      <rect x="21" y="50" width="22" height="5.5" rx="2.75" fill="url(#sb-collar-grad)" />
      <rect x="27" y="51.8" width="10" height="2" rx="1" fill={eyeColor} />
    </svg>
  );
}
