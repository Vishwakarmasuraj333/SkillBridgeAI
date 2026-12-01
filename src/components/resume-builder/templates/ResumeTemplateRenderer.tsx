"use client";

import React from "react";
import { resolveTemplateConfig } from "@/lib/resume-templates/template-registry";
import { normalizeResumeData, renderText, normalizeStringArray } from "@/lib/resume-normalizer";

interface ResumeTemplateRendererProps {
  templateId: string;
  resumeData: unknown;
  mode?: "preview" | "pdf" | "editor";
}

const PALETTES = {
  indigo: { primary: "#2563eb", accent: "#3b82f6", text: "#1e293b", bg: "#eff6ff", border: "#bfdbfe" },
  dark: { primary: "#14181f", accent: "#3b82f6", text: "#1e293b", bg: "#f8fafc", border: "#cbd5e1" },
  emerald: { primary: "#059669", accent: "#10b981", text: "#1e293b", bg: "#ecfdf5", border: "#a7f3d0" },
  violet: { primary: "#6d28d9", accent: "#8b5cf6", text: "#1e293b", bg: "#f5f3ff", border: "#ddd6fe" },
  slate: { primary: "#334155", accent: "#64748b", text: "#1e293b", bg: "#f8fafc", border: "#cbd5e1" },
  amber: { primary: "#d97706", accent: "#f59e0b", text: "#1e293b", bg: "#fffbeb", border: "#fde68a" },
  crimson: { primary: "#b91c1c", accent: "#ef4444", text: "#1e293b", bg: "#fef2f2", border: "#fecaca" },
  teal: { primary: "#0d9488", accent: "#14b8a6", text: "#1e293b", bg: "#f0fdfa", border: "#99f6e4" },
  navy: { primary: "#1e3a8a", accent: "#3b82f6", text: "#1e293b", bg: "#eff6ff", border: "#bfdbfe" },
  purple: { primary: "#7e22ce", accent: "#a855f7", text: "#1e293b", bg: "#faf5ff", border: "#e9d5ff" },
  orange: { primary: "#c2410c", accent: "#f97316", text: "#1e293b", bg: "#fff7ed", border: "#fed7aa" },
  green: { primary: "#15803d", accent: "#22c55e", text: "#1e293b", bg: "#f0fdf4", border: "#bbf7d0" },
  minimal: { primary: "#111827", accent: "#374151", text: "#171717", bg: "#ffffff", border: "#d4d4d8" },
};

const FONT_FAMILIES = {
  sans: "'Inter', system-ui, -apple-system, sans-serif",
  serif: "'Lora', Georgia, 'Times New Roman', serif",
  mono: "'Fira Code', 'Courier New', monospace",
};

export function ResumeTemplateRenderer({
  templateId,
  resumeData,
  mode = "preview",
}: ResumeTemplateRendererProps) {
  const data = normalizeResumeData(resumeData);
  const {
    personalInfo,
    summary,
    skills,
    experience,
    projects,
    education,
    certifications,
    achievements,
    languages,
  } = data;

  const template = resolveTemplateConfig(templateId);
  const palette = PALETTES[template.colorPalette] || PALETTES.indigo;
  const fontFamily = FONT_FAMILIES[template.fontStyle] || FONT_FAMILIES.sans;
  const displayVal = (val: unknown) => renderText(val);
  const isPrint = mode === "pdf";

  const cleanUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

  const contactItems = [
    personalInfo.phone ? displayVal(personalInfo.phone) : "",
    personalInfo.email ? displayVal(personalInfo.email) : "",
    personalInfo.location ? displayVal(personalInfo.location) : "",
    personalInfo.linkedin ? cleanUrl(displayVal(personalInfo.linkedin)) : "",
    personalInfo.github ? cleanUrl(displayVal(personalInfo.github)) : "",
    personalInfo.portfolio ? cleanUrl(displayVal(personalInfo.portfolio)) : "",
  ].filter(Boolean);

  const allSkillsFlat = [
    ...(skills.frontend || []),
    ...(skills.backend || []),
    ...(skills.database || []),
    ...(skills.tools || []),
    ...(skills.other || []),
  ].filter(Boolean);

  const hasCategorizedSkills = Object.values(skills).some((arr) => arr && arr.length > 0);

  const renderExtrasBlock = (headingColor: string, borderColor: string, fontSizeBody = "9px") => {
    const hasCerts = certifications && certifications.length > 0;
    const hasAch = achievements && achievements.length > 0;
    const hasLang = languages && languages.length > 0;
    if (!hasCerts && !hasAch && !hasLang) return null;

    return (
      <div style={{ marginTop: "12px" }}>
        <div
          style={{
            fontSize: "10px",
            fontWeight: "bold",
            textTransform: "uppercase",
            letterSpacing: "0.6px",
            borderBottom: `1px solid ${borderColor}`,
            paddingBottom: "2px",
            marginBottom: "6px",
            color: headingColor,
          }}
        >
          Certifications &amp; Additional
        </div>
        <div style={{ fontSize: fontSizeBody, color: "#374151", display: "flex", flexDirection: "column", gap: "3px" }}>
          {hasCerts && (
            <ul style={{ margin: 0, paddingLeft: "15px", listStyleType: "disc" }}>
              {certifications.map((c, idx) => (
                <li key={idx} style={{ marginBottom: "1.5px" }}>
                  <strong>{displayVal(c.name)}</strong>
                  {c.issuer ? ` — ${displayVal(c.issuer)}` : ""}
                  {c.year ? ` (${displayVal(c.year)})` : ""}
                </li>
              ))}
            </ul>
          )}
          {hasAch && (
            <p style={{ margin: "2px 0 0 0" }}>
              <strong>Awards / Achievements:</strong> {achievements.join(" • ")}
            </p>
          )}
          {hasLang && (
            <p style={{ margin: "2px 0 0 0" }}>
              <strong>Languages:</strong> {languages.join(", ")}
            </p>
          )}
        </div>
      </div>
    );
  };

  // 1. Dark Banner Header Layout (Morgan Maxwell inspired)
  const renderDarkBanner = () => (
    <div style={{ backgroundColor: "#ffffff", color: "#1e293b", minHeight: "100%" }}>
      <div style={{ backgroundColor: "#14181f", color: "#ffffff", padding: "26px 32px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "0.6px", textTransform: "uppercase", margin: "0 0 4px 0" }}>
          {displayVal(personalInfo.fullName) || "Your Name"}
        </h1>
        <p style={{ fontSize: "11px", color: "#cbd5e1", fontWeight: 500, margin: "0 0 12px 0" }}>
          {displayVal(personalInfo.jobTitle)}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", fontSize: "8.8px", color: "#e2e8f0" }}>
          {contactItems.map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {summary && (
          <div style={{ marginBottom: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "1.5px solid #14181f", paddingBottom: "3px", marginBottom: "6px", color: "#14181f" }}>
              Professional Summary
            </div>
            <p style={{ fontSize: "9.3px", margin: 0, lineHeight: 1.45, color: "#334155" }}>{displayVal(summary)}</p>
          </div>
        )}

        {experience.length > 0 && (
          <div style={{ marginBottom: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "1.5px solid #14181f", paddingBottom: "3px", marginBottom: "8px", color: "#14181f" }}>
              Experience
            </div>
            {experience.map((exp, idx) => (
              <div key={idx} style={{ marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.8px", fontWeight: 700, color: "#0f172a" }}>
                  <span>{displayVal(exp.company)} — <span style={{ fontWeight: 600, fontStyle: "italic" }}>{displayVal(exp.role)}</span></span>
                  <span style={{ fontWeight: 500, color: "#475569", fontSize: "8.8px" }}>
                    ({displayVal(exp.startDate)} – {displayVal(exp.endDate)})
                  </span>
                </div>
                {exp.location && <div style={{ fontSize: "8.5px", color: "#64748b", marginBottom: "3px" }}>{displayVal(exp.location)}</div>}
                {exp.bullets.length > 0 && (
                  <ul style={{ margin: "3px 0 0 0", paddingLeft: "15px", fontSize: "9px", color: "#334155", listStyleType: "disc" }}>
                    {normalizeStringArray(exp.bullets).map((b, bi) => (
                      <li key={bi} style={{ marginBottom: "2px" }}>{displayVal(b)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {projects.length > 0 && (
          <div style={{ marginBottom: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "1.5px solid #14181f", paddingBottom: "3px", marginBottom: "6px", color: "#14181f" }}>
              Selected Projects
            </div>
            {projects.map((proj, idx) => (
              <div key={idx} style={{ marginBottom: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", fontWeight: 700 }}>
                  <span>{displayVal(proj.name)}</span>
                  <span style={{ fontSize: "8.5px", color: "#475569" }}>{normalizeStringArray(proj.techStack).join(" • ")}</span>
                </div>
                {proj.description && <p style={{ fontSize: "9px", margin: "2px 0", color: "#334155" }}>{displayVal(proj.description)}</p>}
                {proj.bullets.length > 0 && (
                  <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
                    {normalizeStringArray(proj.bullets).map((b, bi) => (
                      <li key={bi} style={{ marginBottom: "1.5px" }}>{displayVal(b)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {education.length > 0 && (
          <div style={{ marginBottom: "14px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "1.5px solid #14181f", paddingBottom: "3px", marginBottom: "6px", color: "#14181f" }}>
              Education History
            </div>
            {education.map((edu, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "9.2px", marginBottom: "4px" }}>
                <span><strong>{displayVal(edu.institution)}</strong> — {displayVal(edu.degree)} {edu.score ? `(${displayVal(edu.score)})` : ""}</span>
                <span style={{ color: "#475569" }}>({displayVal(edu.year)})</span>
              </div>
            ))}
          </div>
        )}

        {allSkillsFlat.length > 0 && (
          <div style={{ marginBottom: "12px" }}>
            <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "1.5px solid #14181f", paddingBottom: "3px", marginBottom: "6px", color: "#14181f" }}>
              Skills
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3px 16px", fontSize: "9px", color: "#334155" }}>
              {allSkillsFlat.slice(0, 14).map((s, idx) => (
                <div key={idx}>• {s}</div>
              ))}
            </div>
          </div>
        )}

        {renderExtrasBlock("#14181f", "#14181f")}
      </div>
    </div>
  );

  // 2. Warm Editorial Studio Layout (Katie Lawson inspired)
  const renderWarmEditorial = () => {
    const initials = (displayVal(personalInfo.fullName) || "SB")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("");

    return (
      <div style={{ backgroundColor: "#eceae2", color: "#1f2421", padding: "30px 32px", minHeight: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", paddingBottom: "16px", borderBottom: "1px solid #c9c4b7", marginBottom: "16px" }}>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.5px", margin: "0 0 10px 0", color: "#151816" }}>
              {displayVal(personalInfo.fullName) || "Candidate Name"}
            </h1>
            <p style={{ fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#4a5049", margin: "0 0 8px 0" }}>
              {displayVal(personalInfo.jobTitle)}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "8.8px", color: "#3d423e" }}>
              {contactItems.map((c, i) => (
                <span key={i}>{c}</span>
              ))}
            </div>
          </div>
          <div
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "10px",
              backgroundColor: "#262b28",
              color: "#eceae2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
              fontWeight: 800,
              letterSpacing: "1px",
              shrink: 0,
            } as React.CSSProperties}
          >
            {initials || "SB"}
          </div>
        </div>

        {summary && (
          <div style={{ paddingBottom: "14px", borderBottom: "1px solid #c9c4b7", marginBottom: "14px" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "5px" }}>
              {displayVal(personalInfo.jobTitle) || "Professional Profile"}
            </div>
            <p style={{ fontSize: "9.2px", lineHeight: 1.45, margin: 0, color: "#2d322e" }}>{displayVal(summary)}</p>
          </div>
        )}

        {experience.length > 0 && (
          <div style={{ paddingBottom: "14px", borderBottom: "1px solid #c9c4b7", marginBottom: "14px" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "8px" }}>
              Work Experience
            </div>
            <div style={{ display: "grid", gridTemplateColumns: experience.length > 1 ? "1fr 1fr" : "1fr", gap: "14px" }}>
              {experience.map((exp, idx) => (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.2px", fontWeight: 700 }}>
                    <span>{displayVal(exp.role)}</span>
                    <span style={{ fontWeight: 500, fontSize: "8.3px", color: "#4a5049" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
                  </div>
                  <div style={{ fontSize: "8.5px", fontWeight: 600, color: "#4a5049", marginBottom: "3px" }}>{displayVal(exp.company)}</div>
                  {exp.bullets.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: "13px", fontSize: "8.5px", color: "#2d322e", listStyleType: "disc" }}>
                      {normalizeStringArray(exp.bullets).slice(0, 3).map((b, bi) => (
                        <li key={bi} style={{ marginBottom: "2px" }}>{displayVal(b)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {projects.length > 0 && (
          <div style={{ paddingBottom: "14px", borderBottom: "1px solid #c9c4b7", marginBottom: "14px" }}>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "8px" }}>
              Selected Projects
            </div>
            <div style={{ display: "grid", gridTemplateColumns: projects.length > 1 ? "1fr 1fr" : "1fr", gap: "14px" }}>
              {projects.map((proj, idx) => (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.2px", fontWeight: 700, marginBottom: "2px" }}>
                    <span>{displayVal(proj.name)}</span>
                    <span style={{ fontWeight: 500, fontSize: "8px", color: "#4a5049" }}>{normalizeStringArray(proj.techStack).slice(0, 3).join(", ")}</span>
                  </div>
                  <p style={{ fontSize: "8.5px", margin: 0, color: "#2d322e" }}>{displayVal(proj.description)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", paddingBottom: "14px", borderBottom: "1px solid #c9c4b7", marginBottom: "14px" }}>
          <div>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "6px" }}>
              Education
            </div>
            {education.map((edu, idx) => (
              <div key={idx} style={{ fontSize: "8.8px", marginBottom: "5px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <span>{displayVal(edu.degree)}</span>
                  <span style={{ fontWeight: 500 }}>{displayVal(edu.year)}</span>
                </div>
                <div style={{ color: "#4a5049" }}>{displayVal(edu.institution)} {edu.score ? `• ${displayVal(edu.score)}` : ""}</div>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "6px" }}>
              Achievements &amp; Credentials
            </div>
            <div style={{ fontSize: "8.5px", color: "#2d322e", display: "flex", flexDirection: "column", gap: "3px" }}>
              {achievements.map((a, i) => (
                <div key={i}>• {a}</div>
              ))}
              {certifications.map((c, i) => (
                <div key={`c-${i}`}>• {displayVal(c.name)} {c.year ? `(${displayVal(c.year)})` : ""}</div>
              ))}
            </div>
          </div>
        </div>

        {hasCategorizedSkills && (
          <div>
            <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "6px" }}>
              Core Expertise &amp; Tools
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3px 16px", fontSize: "8.6px", color: "#2d322e" }}>
              {allSkillsFlat.slice(0, 14).map((s, i) => (
                <div key={i}>• {s}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // 3. Left-Rail Label Editorial (Olivia Wilson inspired)
  const renderLeftLabel = () => {
    const row = (label: string, content: React.ReactNode) => (
      <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: "16px", padding: "10px 0", borderTop: `1px solid ${palette.border}` }}>
        <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.6px", color: palette.primary }}>
          {label}
        </div>
        <div>{content}</div>
      </div>
    );

    return (
      <div style={{ padding: "28px 30px", backgroundColor: "#ffffff", color: "#1e293b", minHeight: "100%" }}>
        <div style={{ marginBottom: "14px" }}>
          <h1 style={{ fontSize: "23px", fontWeight: 800, letterSpacing: "0.5px", textTransform: "uppercase", color: "#0f172a", margin: "0 0 3px 0" }}>
            {displayVal(personalInfo.fullName) || "Candidate Name"}
          </h1>
          <p style={{ fontSize: "10.5px", fontWeight: 700, color: palette.primary, margin: "0 0 6px 0" }}>
            {displayVal(personalInfo.jobTitle)}
          </p>
          <div style={{ fontSize: "8.8px", color: "#475569" }}>
            {contactItems.join("  |  ")}
          </div>
        </div>

        {summary &&
          row(
            "Summary",
            <p style={{ fontSize: "9.2px", lineHeight: 1.45, margin: 0, color: "#334155" }}>{displayVal(summary)}</p>
          )}

        {experience.length > 0 &&
          row(
            "Work Experience",
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {experience.map((exp, idx) => (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", fontWeight: 700, color: "#0f172a" }}>
                    <span>{displayVal(exp.role)}, {displayVal(exp.company)}</span>
                    <span style={{ fontWeight: 500, fontSize: "8.5px", color: "#475569" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
                  </div>
                  {exp.bullets.length > 0 && (
                    <ul style={{ margin: "3px 0 0 0", paddingLeft: "14px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
                      {normalizeStringArray(exp.bullets).map((b, bi) => (
                        <li key={bi} style={{ marginBottom: "1.5px" }}>{displayVal(b)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

        {projects.length > 0 &&
          row(
            "Projects",
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {projects.map((proj, idx) => (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.3px", fontWeight: 700 }}>
                    <span>{displayVal(proj.name)}</span>
                    <span style={{ fontSize: "8.3px", color: palette.primary }}>{normalizeStringArray(proj.techStack).join(", ")}</span>
                  </div>
                  <p style={{ fontSize: "8.8px", margin: "2px 0 0 0", color: "#334155" }}>{displayVal(proj.description)}</p>
                </div>
              ))}
            </div>
          )}

        {education.length > 0 &&
          row(
            "Education",
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {education.map((edu, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "9px" }}>
                  <span><strong>{displayVal(edu.degree)}</strong> — {displayVal(edu.institution)} {edu.score ? `(${displayVal(edu.score)})` : ""}</span>
                  <span style={{ color: "#475569" }}>{displayVal(edu.year)}</span>
                </div>
              ))}
            </div>
          )}

        {hasCategorizedSkills &&
          row(
            "Skills",
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px", fontSize: "8.8px", color: "#334155" }}>
              {Object.entries(skills).map(([cat, list]) => {
                const arr = normalizeStringArray(list);
                if (arr.length === 0) return null;
                return (
                  <p key={cat} style={{ margin: 0 }}>
                    <strong style={{ textTransform: "capitalize" }}>{cat}:</strong> {arr.join(", ")}
                  </p>
                );
              })}
            </div>
          )}

        {(certifications.length > 0 || achievements.length > 0 || languages.length > 0) &&
          row(
            "Additional",
            <div style={{ fontSize: "8.8px", color: "#334155", display: "flex", flexDirection: "column", gap: "3px" }}>
              {certifications.map((c, i) => (
                <div key={i}>• <strong>{displayVal(c.name)}</strong> {c.issuer ? `— ${displayVal(c.issuer)}` : ""} {c.year ? `(${displayVal(c.year)})` : ""}</div>
              ))}
              {achievements.length > 0 && <div><strong>Achievements:</strong> {achievements.join(" • ")}</div>}
              {languages.length > 0 && <div><strong>Languages:</strong> {languages.join(", ")}</div>}
            </div>
          )}
      </div>
    );
  };

  // 4. UX Grid / Expertise Matrix Layout (Estelle Darcy UX/RN & Iman Ali inspired)
  const renderUxGrid = () => (
    <div style={{ padding: "28px 32px", backgroundColor: "#ffffff", color: "#1e293b", minHeight: "100%" }}>
      <div style={{ borderBottom: `2px solid ${palette.primary}`, paddingBottom: "10px", marginBottom: "14px" }}>
        <h1 style={{ fontSize: "23px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.6px", color: palette.primary, margin: "0 0 2px 0" }}>
          {displayVal(personalInfo.fullName) || "Candidate Name"}
        </h1>
        <p style={{ fontSize: "10.5px", fontWeight: 700, textTransform: "uppercase", color: "#334155", margin: "0 0 6px 0" }}>
          {displayVal(personalInfo.jobTitle)}
        </p>
        <div style={{ fontSize: "8.8px", color: "#475569" }}>
          {contactItems.join("  |  ")}
        </div>
      </div>

      {summary && (
        <p style={{ fontSize: "9.2px", lineHeight: 1.45, color: "#334155", margin: "0 0 14px 0" }}>{displayVal(summary)}</p>
      )}

      {allSkillsFlat.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
            Area of Expertise
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "4px 10px", fontSize: "8.8px", color: "#1e293b" }}>
            {allSkillsFlat.slice(0, 12).map((s, i) => (
              <div key={i} style={{ padding: "2px 0" }}>{s}</div>
            ))}
          </div>
        </div>
      )}

      {achievements.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
            Key Achievements
          </div>
          <ul style={{ margin: 0, paddingLeft: "15px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
            {achievements.map((a, i) => (
              <li key={i} style={{ marginBottom: "2px" }}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {experience.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
            Professional Experience
          </div>
          {experience.map((exp, idx) => (
            <div key={idx} style={{ marginBottom: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", fontWeight: 700, color: "#0f172a" }}>
                <span>{displayVal(exp.role)}, {displayVal(exp.company)}</span>
                <span style={{ fontWeight: 500, color: "#475569", fontSize: "8.5px" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
              </div>
              {exp.bullets.length > 0 && (
                <ul style={{ margin: "3px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
                  {normalizeStringArray(exp.bullets).map((b, bi) => (
                    <li key={bi} style={{ marginBottom: "1.5px" }}>{displayVal(b)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
            Projects
          </div>
          {projects.map((proj, idx) => (
            <div key={idx} style={{ marginBottom: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.3px", fontWeight: 700 }}>
                <span>{displayVal(proj.name)}</span>
                <span style={{ fontSize: "8.3px", color: palette.primary }}>{normalizeStringArray(proj.techStack).join(", ")}</span>
              </div>
              <p style={{ fontSize: "8.8px", margin: "2px 0", color: "#334155" }}>{displayVal(proj.description)}</p>
            </div>
          ))}
        </div>
      )}

      {education.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
            Education
          </div>
          {education.map((edu, idx) => (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", marginBottom: "4px" }}>
              <span><strong>{displayVal(edu.degree)}</strong> — {displayVal(edu.institution)} {edu.score ? `(${displayVal(edu.score)})` : ""}</span>
              <span style={{ color: "#475569" }}>{displayVal(edu.year)}</span>
            </div>
          ))}
        </div>
      )}

      {renderExtrasBlock(palette.primary, palette.border, "8.8px")}
    </div>
  );

  // 5. Split Light Sidebar (Adam Fletcher inspired)
  const renderSplitSidebar = () => (
    <div style={{ backgroundColor: "#ffffff", color: "#1e293b", padding: "26px 28px", minHeight: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `2px solid ${palette.primary}`, paddingBottom: "12px", marginBottom: "16px" }}>
        <div>
          <h1 style={{ fontSize: "22px", fontWeight: 800, textTransform: "uppercase", color: "#0f172a", margin: "0 0 2px 0" }}>
            {displayVal(personalInfo.fullName) || "Candidate Name"}
          </h1>
          <p style={{ fontSize: "10.5px", fontWeight: 600, color: palette.primary, margin: 0 }}>{displayVal(personalInfo.jobTitle)}</p>
        </div>
        <div style={{ textAlign: "right", fontSize: "8.4px", color: "#475569", lineHeight: 1.4 }}>
          {contactItems.slice(0, 4).map((c, i) => (
            <div key={i}>{c}</div>
          ))}
        </div>
      </div>

      {summary && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, marginBottom: "4px" }}>Summary</div>
          <p style={{ fontSize: "9px", lineHeight: 1.42, margin: 0, color: "#334155" }}>{displayVal(summary)}</p>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.85fr", gap: "20px" }}>
        <div style={{ borderRight: `1px solid ${palette.border}`, paddingRight: "14px" }}>
          {education.length > 0 && (
            <div style={{ marginBottom: "14px" }}>
              <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
                Education
              </div>
              {education.map((edu, idx) => (
                <div key={idx} style={{ fontSize: "8.5px", marginBottom: "8px" }}>
                  <div style={{ fontWeight: 700, color: "#0f172a" }}>{displayVal(edu.degree)}</div>
                  <div style={{ color: "#475569" }}>{displayVal(edu.institution)}</div>
                  <div style={{ color: "#64748b" }}>{displayVal(edu.year)} {edu.score ? `• ${displayVal(edu.score)}` : ""}</div>
                </div>
              ))}
            </div>
          )}

          {hasCategorizedSkills && (
            <div style={{ marginBottom: "14px" }}>
              <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
                Key Skills
              </div>
              <ul style={{ margin: 0, paddingLeft: "13px", fontSize: "8.5px", color: "#334155", listStyleType: "disc" }}>
                {allSkillsFlat.slice(0, 14).map((s, i) => (
                  <li key={i} style={{ marginBottom: "2px" }}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {languages.length > 0 && (
            <div>
              <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
                Languages
              </div>
              {languages.map((l, i) => (
                <div key={i} style={{ fontSize: "8.5px", color: "#334155", marginBottom: "2px" }}>• {l}</div>
              ))}
            </div>
          )}
        </div>

        <div>
          {experience.length > 0 && (
            <div style={{ marginBottom: "14px" }}>
              <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
                Professional Experience
              </div>
              {experience.map((exp, idx) => (
                <div key={idx} style={{ marginBottom: "10px" }}>
                  <div style={{ fontSize: "9.3px", fontWeight: 700, color: "#0f172a" }}>{displayVal(exp.role)} — {displayVal(exp.company)}</div>
                  <div style={{ fontSize: "8.3px", color: "#64748b", marginBottom: "3px" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</div>
                  {exp.bullets.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: "14px", fontSize: "8.6px", color: "#334155", listStyleType: "disc" }}>
                      {normalizeStringArray(exp.bullets).map((b, bi) => (
                        <li key={bi} style={{ marginBottom: "1.5px" }}>{displayVal(b)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          {projects.length > 0 && (
            <div>
              <div style={{ fontSize: "9.5px", fontWeight: 800, textTransform: "uppercase", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "6px" }}>
                Projects
              </div>
              {projects.map((proj, idx) => (
                <div key={idx} style={{ marginBottom: "8px" }}>
                  <div style={{ fontSize: "9px", fontWeight: 700 }}>{displayVal(proj.name)}</div>
                  <p style={{ fontSize: "8.5px", margin: "2px 0", color: "#334155" }}>{displayVal(proj.description)}</p>
                </div>
              ))}
            </div>
          )}

          {renderExtrasBlock(palette.primary, palette.border, "8.5px")}
        </div>
      </div>
    </div>
  );

  // 6. Colored Sidebar Layout
  const renderSidebar = () => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", minHeight: "100%", color: palette.text }}>
      <div style={{ backgroundColor: palette.primary, color: "#ffffff", padding: "30px 16px", borderRight: `1px solid ${palette.border}` }}>
        <h1 style={{ fontSize: "18px", fontWeight: "bold", margin: "0 0 4px 0" }}>{displayVal(personalInfo.fullName)}</h1>
        <p style={{ fontSize: "10px", color: "rgba(255,255,255,0.85)", fontWeight: 600, textTransform: "uppercase", marginBottom: "18px" }}>
          {displayVal(personalInfo.jobTitle)}
        </p>

        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "9px", fontWeight: "bold", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.3)", paddingBottom: "3px", marginBottom: "7px" }}>
            Contact
          </div>
          <div style={{ fontSize: "8.3px", display: "flex", flexDirection: "column", gap: "4px", wordBreak: "break-word" }}>
            {contactItems.map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </div>
        </div>

        {hasCategorizedSkills && (
          <div style={{ marginBottom: "18px" }}>
            <div style={{ fontSize: "9px", fontWeight: "bold", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.3)", paddingBottom: "3px", marginBottom: "7px" }}>
              Skills
            </div>
            <div style={{ fontSize: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
              {Object.entries(skills).map(([cat, list]) => {
                const arr = normalizeStringArray(list);
                if (arr.length === 0) return null;
                return (
                  <p key={cat} style={{ margin: 0 }}>
                    <strong style={{ textTransform: "capitalize" }}>{cat}:</strong> {arr.join(", ")}
                  </p>
                );
              })}
            </div>
          </div>
        )}

        {education.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "9px", fontWeight: "bold", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.3)", paddingBottom: "3px", marginBottom: "7px" }}>
              Education
            </div>
            {education.map((edu, idx) => (
              <div key={idx} style={{ fontSize: "8px", marginBottom: "7px" }}>
                <p style={{ fontWeight: "bold", margin: 0 }}>{displayVal(edu.degree)}</p>
                <p style={{ margin: "1px 0 0 0", opacity: 0.9 }}>{displayVal(edu.institution)}</p>
                <p style={{ margin: 0, opacity: 0.78 }}>{displayVal(edu.year)}</p>
              </div>
            ))}
          </div>
        )}

        {languages.length > 0 && (
          <div>
            <div style={{ fontSize: "9px", fontWeight: "bold", textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.3)", paddingBottom: "3px", marginBottom: "6px" }}>
              Languages
            </div>
            <p style={{ fontSize: "8px", margin: 0 }}>{languages.join(", ")}</p>
          </div>
        )}
      </div>

      <div style={{ padding: "28px 20px", backgroundColor: "#ffffff" }}>
        {summary && (
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: "bold", textTransform: "uppercase", borderBottom: `2px solid ${palette.primary}`, paddingBottom: "3px", marginBottom: "7px", color: palette.primary }}>
              About Me
            </div>
            <p style={{ fontSize: "9.2px", margin: 0, lineHeight: 1.42, color: "#374151" }}>{displayVal(summary)}</p>
          </div>
        )}

        {experience.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: "bold", textTransform: "uppercase", borderBottom: `2px solid ${palette.primary}`, paddingBottom: "3px", marginBottom: "7px", color: palette.primary }}>
              Professional Experience
            </div>
            {experience.map((exp, idx) => (
              <div key={idx} style={{ marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.8px", fontWeight: "bold", color: "#111827" }}>
                  <span>{displayVal(exp.role)} at {displayVal(exp.company)}</span>
                  <span style={{ fontWeight: "normal", color: "#6b7280", fontSize: "8.4px" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
                </div>
                {exp.location && <div style={{ fontSize: "8.4px", color: palette.primary, fontStyle: "italic", marginBottom: "3px" }}>{displayVal(exp.location)}</div>}
                {exp.bullets.length > 0 && (
                  <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#475569", listStyleType: "disc" }}>
                    {normalizeStringArray(exp.bullets).map((bullet, bIdx) => (
                      <li key={bIdx} style={{ marginBottom: "1.5px" }}>{displayVal(bullet)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {projects.length > 0 && (
          <div style={{ marginBottom: "14px" }}>
            <div style={{ fontSize: "10.5px", fontWeight: "bold", textTransform: "uppercase", borderBottom: `2px solid ${palette.primary}`, paddingBottom: "3px", marginBottom: "7px", color: palette.primary }}>
              Key Projects
            </div>
            {projects.map((proj, idx) => (
              <div key={idx} style={{ marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.8px", fontWeight: "bold", color: "#111827" }}>
                  <span>{displayVal(proj.name)}</span>
                  <span style={{ fontSize: "8.4px", color: palette.primary }}>{normalizeStringArray(proj.techStack).join(", ")}</span>
                </div>
                <p style={{ fontSize: "8.8px", margin: "2px 0 3px 0", color: "#475569" }}>{displayVal(proj.description)}</p>
                {proj.bullets.length > 0 && (
                  <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#475569", listStyleType: "disc" }}>
                    {normalizeStringArray(proj.bullets).map((bullet, bIdx) => (
                      <li key={bIdx} style={{ marginBottom: "1px" }}>{displayVal(bullet)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {renderExtrasBlock(palette.primary, palette.primary, "8.8px")}
      </div>
    </div>
  );

  // 7. Developer Terminal Layout
  const renderDeveloper = () => (
    <div style={{ padding: "28px", color: "#1e293b", backgroundColor: "#ffffff" }}>
      <div style={{ border: `1px solid ${palette.border}`, borderRadius: "8px", backgroundColor: "#0f172a", color: "#f8fafc", padding: "16px", marginBottom: "18px" }}>
        <div style={{ fontSize: "8.5px", color: "#34d399", marginBottom: "4px" }}>{"// profile.config.json"}</div>
        <h1 style={{ fontSize: "20px", fontWeight: "bold", color: "#ffffff", margin: 0 }}>{displayVal(personalInfo.fullName)}</h1>
        <p style={{ fontSize: "10.5px", color: "#38bdf8", fontWeight: "bold", margin: "2px 0 8px 0" }}>{displayVal(personalInfo.jobTitle)}</p>
        <div style={{ fontSize: "8.5px", color: "#cbd5e1" }}>
          {contactItems.join("  |  ")}
        </div>
      </div>

      {summary && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: "bold", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "5px" }}>&gt;_ Profile</div>
          <p style={{ fontSize: "9.2px", margin: 0, lineHeight: 1.4, color: "#334155" }}>{displayVal(summary)}</p>
        </div>
      )}

      {experience.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: "bold", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "5px" }}>&gt;_ Experience</div>
          {experience.map((exp, idx) => (
            <div key={idx} style={{ marginBottom: "9px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.3px", fontWeight: "bold" }}>
                <span>{displayVal(exp.role)} @ {displayVal(exp.company)}</span>
                <span style={{ color: "#64748b", fontWeight: "normal" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
              </div>
              {exp.bullets.length > 0 && (
                <ul style={{ margin: "3px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
                  {normalizeStringArray(exp.bullets).map((bullet, bIdx) => (
                    <li key={bIdx} style={{ marginBottom: "1.5px" }}>{displayVal(bullet)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: "bold", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "5px" }}>&gt;_ Tech_Projects</div>
          {projects.map((proj, idx) => (
            <div key={idx} style={{ marginBottom: "9px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.3px", fontWeight: "bold" }}>
                <span>{displayVal(proj.name)}</span>
                <span style={{ color: palette.primary }}>[{normalizeStringArray(proj.techStack).join(", ")}]</span>
              </div>
              <p style={{ fontSize: "8.8px", margin: "2px 0 3px 0" }}>{displayVal(proj.description)}</p>
              {proj.bullets.length > 0 && (
                <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: "8.8px", color: "#334155", listStyleType: "disc" }}>
                  {normalizeStringArray(proj.bullets).map((bullet, bIdx) => (
                    <li key={bIdx} style={{ marginBottom: "1px" }}>{displayVal(bullet)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {hasCategorizedSkills && (
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", fontWeight: "bold", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "5px" }}>&gt;_ Skills_Manifest</div>
          <div style={{ fontSize: "8.8px" }}>
            {Object.entries(skills).map(([cat, list]) => {
              const arr = normalizeStringArray(list);
              if (arr.length === 0) return null;
              return (
                <p key={cat} style={{ margin: "2px 0" }}>
                  <strong>const {cat}</strong> = [&quot;{arr.join('", "')}&quot;];
                </p>
              );
            })}
          </div>
        </div>
      )}

      {education.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          <div style={{ fontSize: "10px", fontWeight: "bold", color: palette.primary, borderBottom: `1px solid ${palette.border}`, paddingBottom: "2px", marginBottom: "5px" }}>&gt;_ Education</div>
          {education.map((edu, idx) => (
            <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "8.8px", margin: "3px 0" }}>
              <span><strong>{displayVal(edu.degree)}</strong> — {displayVal(edu.institution)} {edu.score ? `(${displayVal(edu.score)})` : ""}</span>
              <span style={{ color: "#64748b" }}>{displayVal(edu.year)}</span>
            </div>
          ))}
        </div>
      )}

      {renderExtrasBlock(palette.primary, palette.border, "8.8px")}
    </div>
  );

  // 8. ATS Classic & General Standard (Modern, Corporate, Executive, Elegant, Tech, Compact)
  const renderStandard = () => {
    const isCompact = template.layoutType === "compact";
    const isATS = template.layoutType === "ats";
    const bodyPadding = isCompact ? "20px 24px" : "28px 32px";
    const sectionMargin = isCompact ? "9px" : "14px";
    const itemMargin = isCompact ? "6px" : "9px";
    const fontSizeBody = isCompact ? "8.5px" : "9.2px";
    const fontSizeTitle = isCompact ? "9.8px" : "10.5px";

    let headerBlock: React.ReactNode = null;
    if (template.layoutType === "modern" || template.layoutType === "tech") {
      headerBlock = (
        <div style={{ borderLeft: `4px solid ${palette.primary}`, paddingLeft: "14px", marginBottom: "16px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800, color: palette.primary, margin: 0 }}>{displayVal(personalInfo.fullName)}</h1>
          <p style={{ fontSize: "10.5px", fontWeight: 700, color: "#111827", textTransform: "uppercase", margin: "2px 0 6px 0" }}>{displayVal(personalInfo.jobTitle)}</p>
          <div style={{ fontSize: "8.8px", color: "#4b5563" }}>{contactItems.join("  |  ")}</div>
        </div>
      );
    } else if (template.layoutType === "corporate") {
      headerBlock = (
        <div style={{ borderBottom: `3px double ${palette.primary}`, paddingBottom: "10px", marginBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px" }}>
            <div>
              <h1 style={{ fontSize: "22px", fontWeight: 800, color: palette.primary, textTransform: "uppercase", margin: 0 }}>{displayVal(personalInfo.fullName)}</h1>
              <p style={{ fontSize: "10.5px", color: "#4b5563", fontWeight: 700, margin: "2px 0 0 0" }}>{displayVal(personalInfo.jobTitle)}</p>
            </div>
            <div style={{ textAlign: "right", fontSize: "8.5px", color: "#4b5563", lineHeight: 1.35 }}>
              {contactItems.slice(0, 4).map((c, i) => (
                <p key={i} style={{ margin: 0 }}>{c}</p>
              ))}
            </div>
          </div>
        </div>
      );
    } else if (template.layoutType === "elegant") {
      headerBlock = (
        <div style={{ textAlign: "center", borderBottom: `1.5px solid ${palette.primary}`, paddingBottom: "10px", marginBottom: "16px" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "bold", color: "#000000", fontFamily: "Lora, serif", margin: "0 0 4px 0" }}>{displayVal(personalInfo.fullName)}</h1>
          <p style={{ fontSize: "11px", color: "#4b5563", fontStyle: "italic", margin: "0 0 6px 0" }}>{displayVal(personalInfo.jobTitle)}</p>
          <div style={{ fontSize: "8.8px", color: "#4b5563" }}>{contactItems.join("  •  ")}</div>
        </div>
      );
    } else {
      headerBlock = (
        <div style={{ textAlign: "center", borderBottom: `1.5px solid ${isATS ? palette.primary : palette.border}`, paddingBottom: "10px", marginBottom: "14px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px", margin: "0 0 3px 0", color: "#111827" }}>{displayVal(personalInfo.fullName)}</h1>
          <p style={{ fontSize: "10.5px", fontWeight: 600, color: palette.primary, textTransform: "uppercase", margin: "0 0 6px 0" }}>{displayVal(personalInfo.jobTitle)}</p>
          <div style={{ fontSize: "8.8px", color: "#4b5563" }}>{contactItems.join("  •  ")}</div>
        </div>
      );
    }

    const sectionTitleColor = isATS || template.layoutType === "modern" ? palette.primary : "#111827";

    return (
      <div style={{ padding: bodyPadding, color: palette.text, backgroundColor: "#ffffff", ...(isPrint ? {} : { maxWidth: "800px", margin: "0 auto" }) }}>
        {headerBlock}

        {summary && (
          <div style={{ marginBottom: sectionMargin }}>
            <div style={{ fontSize: fontSizeTitle, fontWeight: "bold", textTransform: "uppercase", borderBottom: `1.5px solid ${sectionTitleColor}`, paddingBottom: "2px", marginBottom: "5px", color: sectionTitleColor }}>
              Professional Summary
            </div>
            <p style={{ fontSize: fontSizeBody, margin: 0, lineHeight: 1.42, color: "#374151" }}>{displayVal(summary)}</p>
          </div>
        )}

        {experience.length > 0 && (
          <div style={{ marginBottom: sectionMargin }}>
            <div style={{ fontSize: fontSizeTitle, fontWeight: "bold", textTransform: "uppercase", borderBottom: `1.5px solid ${sectionTitleColor}`, paddingBottom: "2px", marginBottom: "6px", color: sectionTitleColor }}>
              Work Experience
            </div>
            {experience.map((exp, idx) => (
              <div key={idx} style={{ marginBottom: itemMargin }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: fontSizeBody, fontWeight: "bold", color: "#111827" }}>
                  <span>{displayVal(exp.role)} — {displayVal(exp.company)}</span>
                  <span style={{ fontWeight: "normal", color: "#4b5563" }}>{displayVal(exp.startDate)} – {displayVal(exp.endDate)}</span>
                </div>
                {exp.location && <div style={{ fontSize: isCompact ? "8px" : "8.5px", color: "#6b7280", fontStyle: "italic", marginBottom: "3px" }}>{displayVal(exp.location)}</div>}
                {exp.bullets.length > 0 && (
                  <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: fontSizeBody, color: "#374151", listStyleType: "disc" }}>
                    {normalizeStringArray(exp.bullets).map((bullet, bIdx) => (
                      <li key={bIdx} style={{ marginBottom: "1.5px" }}>{displayVal(bullet)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {projects.length > 0 && (
          <div style={{ marginBottom: sectionMargin }}>
            <div style={{ fontSize: fontSizeTitle, fontWeight: "bold", textTransform: "uppercase", borderBottom: `1.5px solid ${sectionTitleColor}`, paddingBottom: "2px", marginBottom: "6px", color: sectionTitleColor }}>
              Projects
            </div>
            {projects.map((proj, idx) => (
              <div key={idx} style={{ marginBottom: itemMargin }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: fontSizeBody, fontWeight: "bold", color: "#111827" }}>
                  <span>{displayVal(proj.name)}</span>
                  <span style={{ fontSize: isCompact ? "7.5px" : "8px", color: palette.primary }}>{normalizeStringArray(proj.techStack).join(", ")}</span>
                </div>
                <p style={{ fontSize: fontSizeBody, margin: "2px 0 3px 0", color: "#374151" }}>{displayVal(proj.description)}</p>
                {proj.bullets.length > 0 && (
                  <ul style={{ margin: "2px 0 0 0", paddingLeft: "15px", fontSize: fontSizeBody, color: "#374151", listStyleType: "disc" }}>
                    {normalizeStringArray(proj.bullets).map((bullet, bIdx) => (
                      <li key={bIdx} style={{ marginBottom: "1.5px" }}>{displayVal(bullet)}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {hasCategorizedSkills && (
          <div style={{ marginBottom: sectionMargin }}>
            <div style={{ fontSize: fontSizeTitle, fontWeight: "bold", textTransform: "uppercase", borderBottom: `1.5px solid ${sectionTitleColor}`, paddingBottom: "2px", marginBottom: "6px", color: sectionTitleColor }}>
              Skills
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px", fontSize: fontSizeBody }}>
              {skills.frontend.length > 0 && <p style={{ margin: 0 }}><strong>Frontend:</strong> {skills.frontend.join(", ")}</p>}
              {skills.backend.length > 0 && <p style={{ margin: 0 }}><strong>Backend:</strong> {skills.backend.join(", ")}</p>}
              {skills.database.length > 0 && <p style={{ margin: 0 }}><strong>Databases:</strong> {skills.database.join(", ")}</p>}
              {skills.tools.length > 0 && <p style={{ margin: 0 }}><strong>Tools:</strong> {skills.tools.join(", ")}</p>}
              {skills.other.length > 0 && <p style={{ margin: 0 }}><strong>Other:</strong> {skills.other.join(", ")}</p>}
            </div>
          </div>
        )}

        {education.length > 0 && (
          <div style={{ marginBottom: sectionMargin }}>
            <div style={{ fontSize: fontSizeTitle, fontWeight: "bold", textTransform: "uppercase", borderBottom: `1.5px solid ${sectionTitleColor}`, paddingBottom: "2px", marginBottom: "6px", color: sectionTitleColor }}>
              Education
            </div>
            {education.map((edu, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: fontSizeBody, marginBottom: "4px" }}>
                <span><strong>{displayVal(edu.degree)}</strong> — {displayVal(edu.institution)} {edu.score ? `(${displayVal(edu.score)})` : ""}</span>
                <span style={{ color: "#4b5563" }}>{displayVal(edu.year)}</span>
              </div>
            ))}
          </div>
        )}

        {renderExtrasBlock(sectionTitleColor, sectionTitleColor, fontSizeBody)}
      </div>
    );
  };

  const getLayout = () => {
    switch (template.layoutType) {
      case "dark-banner":
        return renderDarkBanner();
      case "warm-editorial":
        return renderWarmEditorial();
      case "left-label":
        return renderLeftLabel();
      case "ux-grid":
        return renderUxGrid();
      case "split-sidebar":
        return renderSplitSidebar();
      case "sidebar":
        return renderSidebar();
      case "developer":
        return renderDeveloper();
      default:
        return renderStandard();
    }
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        fontFamily,
        WebkitFontSmoothing: "antialiased",
      }}
      className={`resume-template-container template-${template.id}`}
    >
      {getLayout()}
    </div>
  );
}
