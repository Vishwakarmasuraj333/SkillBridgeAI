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
  const eyeColor = isError ? "#f87171" : isThinking ? "#22d3ee" : "#34d399";
  const antennaColor = isError ? "#f87171" : isThinking ? "#22d3ee" : "#34d399";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="sb-bot-float select-none drop-shadow-[0_4px_10px_rgba(16,185,129,0.28)]"
    >
      <defs>
        <linearGradient id="sb-shell-grad" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="48%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <radialGradient id="sb-visor-grad" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#132f26" />
          <stop offset="100%" stopColor="#050d0a" />
        </radialGradient>
        <linearGradient id="sb-specular" x1="18" y1="12" x2="46" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sb-body-grad" x1="20" y1="45" x2="44" y2="57" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>
      </defs>

      {/* Soft animated floor shadow */}
      <ellipse cx="32" cy="60.5" rx="14" ry="2.4" fill="#047857" fillOpacity="0.28" className="sb-bot-shadow" />

      {/* Animated walking mini-feet */}
      <g className="sb-bot-foot-left">
        <rect x="22" y="54.5" width="7" height="4.5" rx="2.25" fill="#065f46" stroke="#6ee7b7" strokeOpacity="0.45" strokeWidth="0.7" />
      </g>
      <g className="sb-bot-foot-right">
        <rect x="35" y="54.5" width="7" height="4.5" rx="2.25" fill="#065f46" stroke="#6ee7b7" strokeOpacity="0.45" strokeWidth="0.7" />
      </g>

      {/* Compact torso / shoulder core */}
      <rect x="21" y="47" width="22" height="8.5" rx="4.25" fill="url(#sb-body-grad)" stroke="#a7f3d0" strokeOpacity="0.35" strokeWidth="0.8" />
      <rect x="26.5" y="50.2" width="11" height="2.2" rx="1.1" fill={eyeColor} />

      {/* Waving robot arms */}
      <g className="sb-bot-arm-left">
        <rect x="7" y="39" width="5.5" height="11" rx="2.75" fill="#10b981" stroke="#a7f3d0" strokeOpacity="0.4" strokeWidth="0.8" />
      </g>
      <g className="sb-bot-arm-right">
        <rect x="51.5" y="39" width="5.5" height="11" rx="2.75" fill="#10b981" stroke="#a7f3d0" strokeOpacity="0.4" strokeWidth="0.8" />
      </g>

      <g className="sb-bot-head">
        {/* Antenna stem & pulsing beacon */}
        <line x1="32" y1="7.5" x2="32" y2="14" stroke="#059669" strokeWidth="2.8" strokeLinecap="round" />
        <circle
          cx="32"
          cy="6.2"
          r={isThinking ? "3.8" : "3.2"}
          fill={antennaColor}
          stroke="#ffffff"
          strokeWidth="1.2"
          className="sb-bot-antenna"
        />

        {/* Side audio pods */}
        <rect x="7.5" y="24.5" width="5.5" height="11.5" rx="2.75" fill="#059669" stroke="#a7f3d0" strokeOpacity="0.4" strokeWidth="0.8" />
        <rect x="51" y="24.5" width="5.5" height="11.5" rx="2.75" fill="#059669" stroke="#a7f3d0" strokeOpacity="0.4" strokeWidth="0.8" />

        {/* 3D-inspired rounded robot head */}
        <rect
          x="11.5"
          y="13.5"
          width="41"
          height="33"
          rx="15"
          fill="url(#sb-shell-grad)"
          stroke="#a7f3d0"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />

        {/* Top shell specular reflection */}
        <path d="M18 17.5 C23 14.5, 41 14.5, 46 17.5 C43 21.2, 21 21.2, 18 17.5 Z" fill="url(#sb-specular)" />

        {/* Dark glass visor */}
        <rect
          x="17.2"
          y="21"
          width="29.6"
          height="19"
          rx="9.5"
          fill="url(#sb-visor-grad)"
          stroke="#34d399"
          strokeOpacity="0.5"
          strokeWidth="1"
        />

        {/* Subtle visor glass sheen */}
        <path d="M20.5 23.4 C25.5 22, 38.5 22, 43.5 23.4" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="1.2" strokeLinecap="round" />

        {/* Expressive animated blinking eyes */}
        <ellipse cx="25.8" cy="29.5" rx="2.6" ry={isThinking ? "3.0" : "3.4"} fill={eyeColor} className="sb-bot-eye" />
        <ellipse cx="38.2" cy="29.5" rx="2.6" ry={isThinking ? "3.0" : "3.4"} fill={eyeColor} className="sb-bot-eye" />
        <circle cx="25" cy="28.1" r="0.95" fill="#ecfdf5" />
        <circle cx="37.4" cy="28.1" r="0.95" fill="#ecfdf5" />

        {/* Friendly mouth expression */}
        {isError ? (
          <path d="M28 36.8 Q32 34.8 36 36.8" stroke="#fca5a5" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        ) : (
          <path
            d={isThinking ? "M26.8 35 Q32 38.8 37.2 35" : "M28 35.5 Q32 37.8 36 35.5"}
            stroke="#6ee7b7"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </g>
    </svg>
  );
}
