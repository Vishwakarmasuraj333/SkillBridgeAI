import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import FloatingAIAssistant from "@/components/ai-assistant/FloatingAIAssistant";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl = process.env.APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "SkillBridge AI — Intelligent Career & Developer Intelligence Platform",
    template: "%s | SkillBridge AI",
  },
  description:
    "ATS resume intelligence, structured resume builder, job description matching, GitHub repository analyzer, interactive interview coach, and reproducible ML career insights.",
  openGraph: {
    title: "SkillBridge AI — Intelligent Career & Developer Intelligence Platform",
    description:
      "Analyze resumes, evaluate GitHub repositories, match job descriptions, and explore reproducible ML career diagnostics.",
    type: "website",
    siteName: "SkillBridge AI",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {children}
          <FloatingAIAssistant />
        </ThemeProvider>
      </body>
    </html>
  );
}
