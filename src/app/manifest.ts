import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SkillBridge AI — Career & Developer Intelligence",
    short_name: "SkillBridge AI",
    description:
      "AI resume intelligence, structured resume builder, job description matcher, GitHub repository analyzer, and ML career insights.",
    start_url: "/",
    display: "standalone",
    background_color: "#101713",
    theme_color: "#087F5B",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
  };
}
