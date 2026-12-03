"use client";

import React, { useEffect, useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Code2, Copy, Download, GitBranch, Sparkles } from "lucide-react";

const KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "async", "await", "if", "else", "for", "while",
  "switch", "case", "break", "continue", "try", "catch", "finally", "throw", "new", "class",
  "extends", "import", "from", "export", "default", "interface", "type", "enum", "true", "false",
  "null", "undefined", "def", "elif", "in", "not", "and", "or", "with", "as", "pass", "yield",
  "SELECT", "FROM", "WHERE", "INSERT", "UPDATE", "DELETE", "JOIN", "ON", "GROUP", "ORDER", "BY",
  "LIMIT", "CREATE", "TABLE", "INDEX", "AND", "OR", "NOT", "NULL", "AS", "select", "from", "where",
]);

function highlightCodeLine(line: string): React.ReactNode[] {
  if (!line) return [" "];
  const trimmed = line.trimStart();
  if (trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("--")) {
    return [<span key="c" className="text-zinc-500 italic">{line}</span>];
  }

  const tokenRegex = /("[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'|`[^`\\]*(?:\\.[^`\\]*)*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) {
      parts.push(<span key={k++} className="text-amber-300">{token}</span>);
    } else if (/^\d/.test(token)) {
      parts.push(<span key={k++} className="text-cyan-300">{token}</span>);
    } else if (KEYWORDS.has(token)) {
      parts.push(<span key={k++} className="text-emerald-400 font-medium">{token}</span>);
    } else {
      parts.push(token);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts.length > 0 ? parts : [" "];
}

export function sanitizeSvgForRender(rawSvg: string): string {
  const startIdx = rawSvg.search(/<svg\b/i);
  const endIdx = rawSvg.search(/<\/svg>/i);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return "";
  }
  return rawSvg
    .slice(startIdx, endIdx + 6)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

export async function downloadSvgAsPng(svgText: string, filename = "skillbridge-diagram.png") {
  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG rasterize failed"));
      img.src = url;
    });
    const width = Math.max(800, img.naturalWidth || 960);
    const height = Math.max(450, img.naturalHeight || 540);
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(2, 2);
    ctx.fillStyle = "#0b1410";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadSvgFile(svgText: string, filename = "skillbridge-diagram.svg") {
  const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MermaidDiagramBlock({ code }: { code: string }) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [svgOutput, setSvgOutput] = useState<string>("");
  const [viewMode, setViewMode] = useState<"diagram" | "code">("diagram");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const trimmed = code.trim();
    if (trimmed.length < 12) return;

    (async () => {
      try {
        const mermaidMod = await import("mermaid");
        const mermaid = mermaidMod.default;
        const isLight =
          typeof document !== "undefined" &&
          document.documentElement.classList.contains("light-theme");

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: isLight ? "default" : "dark",
          themeVariables: isLight
            ? {
                primaryColor: "#d1fae5",
                primaryBorderColor: "#059669",
                primaryTextColor: "#0c1712",
                lineColor: "#059669",
              }
            : {
                primaryColor: "#11221b",
                primaryBorderColor: "#10b981",
                primaryTextColor: "#e6efe9",
                lineColor: "#10b981",
                secondaryColor: "#162922",
                tertiaryColor: "#0e1a15",
              },
        });

        const isValid = await mermaid.parse(trimmed, { suppressErrors: true });
        if (!isValid || !active) return;

        const { svg } = await mermaid.render(`sb-mmd-${reactId}`, trimmed);
        if (active && svg) {
          setSvgOutput(sanitizeSvgForRender(svg));
        }
      } catch {
        // Ignore partial-stream syntax errors silently until valid
      }
    })();

    return () => {
      active = false;
    };
  }, [code, reactId]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const showDiagram = Boolean(svgOutput) && viewMode === "diagram";

  return (
    <div className="my-3 rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-border bg-secondary/40 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
          <GitBranch className="h-3.5 w-3.5" />
          <span>Interactive Flow &amp; Architecture Diagram</span>
        </span>
        <div className="flex items-center gap-1.5">
          {svgOutput && (
            <>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === "diagram" ? "code" : "diagram")}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
              >
                <Code2 className="h-3 w-3" />
                <span>{viewMode === "diagram" ? "Source" : "Diagram"}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSvgFile(svgOutput)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSvgAsPng(svgOutput).catch(() => null)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary text-primary-foreground hover:opacity-95 text-[11px] font-semibold cursor-pointer"
              >
                <Download className="h-3 w-3" />
                <span>PNG</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>

      {showDiagram ? (
        <div
          className="p-4 overflow-x-auto flex justify-center bg-background/60 [&_svg]:max-w-full [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svgOutput }}
        />
      ) : (
        <pre className="p-3.5 text-xs font-mono overflow-x-auto bg-[#0b110e] text-[#e6efe9] leading-relaxed">
          {code}
        </pre>
      )}
    </div>
  );
}

function SvgVisualBlock({ code }: { code: string }) {
  const safeSvg = sanitizeSvgForRender(code);
  const [showCode, setShowCode] = useState(false);
  if (!safeSvg) {
    return <CodeBlock language="svg" code={code} />;
  }

  return (
    <div className="my-3 rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-border bg-secondary/40 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Generated Vector Visual</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCode((s) => !s)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
          >
            <Code2 className="h-3 w-3" />
            <span>{showCode ? "Preview" : "SVG Code"}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadSvgFile(safeSvg, "skillbridge-visual.svg")}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
          >
            <Download className="h-3 w-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={() => downloadSvgAsPng(safeSvg, "skillbridge-visual.png").catch(() => null)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary text-primary-foreground hover:opacity-95 text-[11px] font-semibold cursor-pointer"
          >
            <Download className="h-3 w-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {showCode ? (
        <pre className="p-3.5 text-xs font-mono overflow-x-auto bg-[#0b110e] text-[#e6efe9] leading-relaxed">
          {code}
        </pre>
      ) : (
        <div
          className="p-4 flex justify-center bg-background/60 [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:rounded-xl"
          dangerouslySetInnerHTML={{ __html: safeSvg }}
        />
      )}
    </div>
  );
}

function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const normalizedLang = language.toLowerCase().trim();
  if (normalizedLang === "mermaid") {
    return <MermaidDiagramBlock code={code} />;
  }
  if (normalizedLang === "svg" && code.includes("<svg") && code.includes("</svg>")) {
    return <SvgVisualBlock code={code} />;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const lines = code.replace(/\n$/, "").split("\n");

  return (
    <div className="my-2.5 rounded-xl border border-border bg-[#0b110e] text-[#e6efe9] overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-white/[0.03] text-xs">
        <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? "Copied" : "Copy code"}</span>
        </button>
      </div>
      <div className="overflow-x-auto p-3 text-xs font-mono leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx}>
                <td className="select-none pr-3 text-right text-zinc-500 w-7 align-top">
                  {idx + 1}
                </td>
                <td className="whitespace-pre text-[#e6efe9]">{highlightCodeLine(line)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="prose-sm max-w-none text-foreground leading-relaxed space-y-2.5 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="text-base font-bold mt-3.5 mb-1.5 text-foreground">{children}</h1>,
          h2: ({ children }) => <h2 className="text-sm font-bold mt-3 mb-1.5 text-foreground">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xs font-bold uppercase tracking-wide mt-2.5 mb-1 text-primary">{children}</h3>,
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          hr: () => <hr className="my-3 border-border" />,
          a: ({ href, children }) => {
            const safeHref =
              href && (href.startsWith("https://") || href.startsWith("http://") || href.startsWith("/"))
                ? href
                : "#";
            return (
              <a
                href={safeHref}
                target={safeHref.startsWith("/") ? undefined : "_blank"}
                rel={safeHref.startsWith("/") ? undefined : "noopener noreferrer"}
                className="text-primary underline underline-offset-2 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => {
            const srcStr = typeof src === "string" ? src : "";
            const isSafeImg =
              srcStr.startsWith("https://") ||
              srcStr.startsWith("http://") ||
              srcStr.startsWith("/") ||
              srcStr.startsWith("data:image/png;base64,") ||
              srcStr.startsWith("data:image/jpeg;base64,") ||
              srcStr.startsWith("data:image/webp;base64,") ||
              srcStr.startsWith("data:image/svg+xml;base64,");
            if (!isSafeImg) return null;
            return (
              <figure className="my-3 rounded-2xl border border-border bg-card p-3 space-y-2 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={srcStr}
                  alt={alt || "Generated visual"}
                  className="max-w-full h-auto rounded-xl mx-auto"
                />
                {alt && (
                  <figcaption className="text-[11px] text-center text-muted-foreground">
                    {alt}
                  </figcaption>
                )}
              </figure>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary pl-3 italic text-muted-foreground my-2">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 rounded-xl border border-border shadow-xs">
              <table className="w-full text-left text-xs border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-secondary/75 border-b border-border text-foreground">{children}</thead>
          ),
          tr: ({ children }) => (
            <tr className="even:bg-secondary/20 hover:bg-secondary/35 transition-colors">{children}</tr>
          ),
          th: ({ children }) => <th className="px-3 py-2 font-semibold whitespace-nowrap">{children}</th>,
          td: ({ children }) => <td className="px-3 py-2 border-t border-border align-top">{children}</td>,
          code: ({ className, children }) => {
            const match = /language-([\w-]+)/.exec(className || "");
            const text = String(children).replace(/\n$/, "");
            const isBlock = Boolean(match) || text.includes("\n");
            if (isBlock) {
              return <CodeBlock language={match?.[1] || "text"} code={text} />;
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-secondary text-primary font-mono text-[0.85em]">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
