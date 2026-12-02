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
          background: "linear-gradient(135deg, #0F241B 0%, #07110D 100%)",
          borderRadius: 42,
          border: "4px solid rgba(52, 211, 153, 0.55)",
        }}
      >
        <svg width="132" height="132" viewBox="0 0 64 64" fill="none">
          <path
            d="M14 45.5C20.5 31 31.5 23.2 48.5 19.8"
            stroke="#10B981"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M16 47C28 47 38.5 39.5 47 28.5"
            stroke="#2DD4BF"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line x1="25.5" y1="35.5" x2="25.5" y2="45.5" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="36.5" y1="27" x2="36.5" y2="39.5" stroke="#2DD4BF" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="15" cy="46" r="4.4" fill="#064E3B" stroke="#34D399" strokeWidth="2.5" />
          <circle cx="48.5" cy="19.8" r="4.8" fill="#10B981" stroke="#ECFDF5" strokeWidth="2" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
