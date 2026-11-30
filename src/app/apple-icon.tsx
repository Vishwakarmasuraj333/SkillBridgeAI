import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#101713",
          borderRadius: 40,
          border: "4px solid #087F5B",
        }}
      >
        <svg width="120" height="120" viewBox="0 0 64 64" fill="none">
          <path
            d="M14 46L28 32L37 39L50 18"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M41 18H50V27"
            stroke="#10B981"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="46" r="4.5" fill="#F7F8F5" stroke="#087F5B" strokeWidth="2.5" />
          <circle cx="28" cy="32" r="4.5" fill="#F7F8F5" stroke="#087F5B" strokeWidth="2.5" />
          <circle cx="37" cy="39" r="4.5" fill="#F7F8F5" stroke="#087F5B" strokeWidth="2.5" />
          <circle cx="50" cy="18" r="5" fill="#10B981" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
