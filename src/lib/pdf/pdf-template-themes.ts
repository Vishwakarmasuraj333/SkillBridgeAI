import {
  resolveTemplateConfig,
  type TemplateColorPalette,
  type TemplateLayoutType,
} from "../resume-templates/template-registry";

export interface PdfRgb {
  r: number;
  g: number;
  b: number;
}

export interface PdfTheme {
  templateId: string;
  templateName: string;
  primaryColor: PdfRgb;
  secondaryColor: PdfRgb;
  textColor: PdfRgb;
  mutedColor: PdfRgb;
  backgroundColor: PdfRgb;
  headingColor: PdfRgb;
  accentColor: PdfRgb;
  borderColor: PdfRgb;
  layoutType: TemplateLayoutType;
  fontStyle: "sans" | "serif" | "mono";
}

const PALETTE_HEX: Record<
  TemplateColorPalette,
  {
    primary: string;
    secondary: string;
    text: string;
    muted: string;
    bg: string;
    heading: string;
    accent: string;
    border: string;
  }
> = {
  indigo: {
    primary: "#2563eb",
    secondary: "#3b82f6",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#1e3a8a",
    accent: "#eff6ff",
    border: "#bfdbfe",
  },
  dark: {
    primary: "#14181f",
    secondary: "#3b82f6",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#0f172a",
    accent: "#f1f5f9",
    border: "#cbd5e1",
  },
  emerald: {
    primary: "#059669",
    secondary: "#10b981",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#065f46",
    accent: "#ecfdf5",
    border: "#a7f3d0",
  },
  violet: {
    primary: "#6d28d9",
    secondary: "#8b5cf6",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#5b21b6",
    accent: "#f5f3ff",
    border: "#ddd6fe",
  },
  slate: {
    primary: "#334155",
    secondary: "#64748b",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#0f172a",
    accent: "#f8fafc",
    border: "#cbd5e1",
  },
  amber: {
    primary: "#d97706",
    secondary: "#f59e0b",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#92400e",
    accent: "#fffbeb",
    border: "#fde68a",
  },
  crimson: {
    primary: "#b91c1c",
    secondary: "#ef4444",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#991b1b",
    accent: "#fef2f2",
    border: "#fecaca",
  },
  teal: {
    primary: "#0d9488",
    secondary: "#14b8a6",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#115e59",
    accent: "#f0fdfa",
    border: "#99f6e4",
  },
  navy: {
    primary: "#1e3a8a",
    secondary: "#3b82f6",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#1e3a8a",
    accent: "#eff6ff",
    border: "#bfdbfe",
  },
  purple: {
    primary: "#7e22ce",
    secondary: "#a855f7",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#6b21a8",
    accent: "#faf5ff",
    border: "#e9d5ff",
  },
  orange: {
    primary: "#c2410c",
    secondary: "#f97316",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#9a3412",
    accent: "#fff7ed",
    border: "#fed7aa",
  },
  green: {
    primary: "#15803d",
    secondary: "#22c55e",
    text: "#1e293b",
    muted: "#475569",
    bg: "#ffffff",
    heading: "#166534",
    accent: "#f0fdf4",
    border: "#bbf7d0",
  },
  minimal: {
    primary: "#111827",
    secondary: "#374151",
    text: "#171717",
    muted: "#52525b",
    bg: "#ffffff",
    heading: "#111827",
    accent: "#f4f4f5",
    border: "#d4d4d8",
  },
};

function hexToRgb(hex: string): PdfRgb {
  const cleanHex = hex.replace("#", "");
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return { r, g, b };
}

export function getPdfTheme(templateId?: string): PdfTheme {
  const config = resolveTemplateConfig(templateId);
  const rawTheme = PALETTE_HEX[config.colorPalette] || PALETTE_HEX.indigo;
  const bgHex = config.layoutType === "warm-editorial" ? "#eceae2" : rawTheme.bg;

  return {
    templateId: config.id,
    templateName: config.name,
    primaryColor: hexToRgb(rawTheme.primary),
    secondaryColor: hexToRgb(rawTheme.secondary),
    textColor: hexToRgb(rawTheme.text),
    mutedColor: hexToRgb(rawTheme.muted),
    backgroundColor: hexToRgb(bgHex),
    headingColor: hexToRgb(rawTheme.heading),
    accentColor: hexToRgb(rawTheme.accent),
    borderColor: hexToRgb(rawTheme.border),
    layoutType: config.layoutType,
    fontStyle: config.fontStyle,
  };
}
