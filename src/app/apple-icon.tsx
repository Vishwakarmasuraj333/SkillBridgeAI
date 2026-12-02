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
          background: "linear-gradient(135deg, #122B20 0%, #0A1A13 55%, #050D09 100%)",
          borderRadius: 42,
          border: "4px solid rgba(52, 211, 153, 0.65)",
        }}
      >
        <svg width="136" height="136" viewBox="0 0 64 64" fill="none">
          <path
            d="M27.2 22.5C27.2 19.1 16.1 18.8 15.9 24.5C15.6 30.3 27.6 30.8 27.3 37.9C27.1 44.1 15.9 44.4 15.1 40.1"
            stroke="#34D399"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M33.6 20.3V43.2M33.6 20.3H41.1C45.6 20.3 47.5 22.7 47.5 25.7C47.5 28.9 45.2 31.3 40.8 31.3H33.6M33.6 31.3H41.7C46.7 31.3 48.7 34.0 48.7 37.3C48.7 41.1 46.3 43.2 41.5 43.2H33.6"
            stroke="#2DD4BF"
            strokeWidth="4.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.7 50.4C26 46.1 38 46.1 47.3 50.4"
            stroke="#A7F3D0"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="16.4" cy="50.4" r="2" fill="#34D399" />
          <circle cx="47.6" cy="50.4" r="2" fill="#2DD4BF" />
          <path
            d="M50.4 10.9L51.5 13.6L54.1 14.7L51.5 15.8L50.4 18.4L49.3 15.8L46.7 14.7L49.3 13.6Z"
            fill="#A7F3D0"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
