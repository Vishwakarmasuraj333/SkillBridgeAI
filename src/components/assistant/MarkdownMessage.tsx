"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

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

function CodeBlock({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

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
          h1: ({ children }) => <h1 className="text-base font-bold mt-3 mb-1.5">{children}</h1>,
          h2: ({ children }) => <h2 className="text-sm font-bold mt-3 mb-1.5">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xs font-bold uppercase tracking-wide mt-2.5 mb-1">{children}</h3>,
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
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
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary pl-3 italic text-muted-foreground my-2">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2.5 rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-secondary/60 border-b border-border">{children}</thead>
          ),
          th: ({ children }) => <th className="px-2.5 py-1.5 font-semibold">{children}</th>,
          td: ({ children }) => <td className="px-2.5 py-1.5 border-t border-border">{children}</td>,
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
