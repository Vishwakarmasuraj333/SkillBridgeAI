"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  Minus,
  Maximize2,
  Minimize2,
  Send,
  Square,
  RotateCcw,
  Plus,
  Trash2,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
  LogIn,
  ChevronRight,
} from "lucide-react";
import { MarkdownMessage } from "@/components/assistant/MarkdownMessage";
import type {
  AvailableAIProviderModel,
  PageGuideContext,
} from "@/lib/assistant/floating-logic";
import { SkillBridgeBotMascot } from "./SkillBridgeBotMascot";

interface FloatingMessage {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  model?: string;
  status?: string;
  retryPrompt?: string;
}

interface FloatingInitResponse {
  authenticated: boolean;
  user?: { id: string; name: string };
  providers: AvailableAIProviderModel[];
  pageGuide: PageGuideContext;
  activeConversation: {
    id: string;
    title: string;
    messages: Array<{
      id: string;
      role: string;
      content: string;
      status: string;
      model: string | null;
      errorMessage: string | null;
    }>;
  } | null;
  conversations: Array<{ id: string; title: string }>;
}

export default function FloatingAIAssistant() {
  const pathname = usePathname() || "/";
  const hideWidget = pathname.startsWith("/dashboard/assistant");

  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showGreeting, setShowGreeting] = useState(true);
  const [hasUnread, setHasUnread] = useState(false);

  const [loadingInit, setLoadingInit] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [providers, setProviders] = useState<AvailableAIProviderModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [pageGuide, setPageGuide] = useState<PageGuideContext | null>(null);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<FloatingMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (hideWidget) return;
    let active = true;
    (async () => {
      try {
        const params = new URLSearchParams({ path: pathname });
        const res = await fetch(`/api/assistant/chat?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as FloatingInitResponse;
        if (!active) return;
        setAuthenticated(json.authenticated);
        setProviders(json.providers || []);
        setPageGuide(json.pageGuide || null);
        if (json.providers?.length > 0) {
          setSelectedModelId((prev) =>
            prev && json.providers.some((p) => p.id === prev) ? prev : json.providers[0].id
          );
        }
        if (json.activeConversation) {
          setConversationId(json.activeConversation.id);
          setMessages(
            json.activeConversation.messages
              .filter((m) => m.role === "user" || m.role === "assistant")
              .map((m) => ({
                id: m.id,
                role:
                  m.status === "FAILED" && m.errorMessage
                    ? "error"
                    : (m.role as "user" | "assistant"),
                content: m.errorMessage && m.status === "FAILED" ? m.errorMessage : m.content,
                model: m.model ?? undefined,
                status: m.status,
              }))
          );
        } else {
          setConversationId(null);
          setMessages([]);
        }
      } catch {
        // Handled gracefully in UI
      } finally {
        if (active) setLoadingInit(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hideWidget, pathname]);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, messages.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Clean up active stream if component unmounts
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function openPanel() {
    setIsOpen(true);
    setHasUnread(false);
    setShowGreeting(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
  }

  function closePanel() {
    setIsOpen(false);
    setConfirmClear(false);
    setTimeout(() => {
      launcherRef.current?.focus();
    }, 50);
  }

  function startNewChat() {
    abortRef.current?.abort();
    setStreaming(false);
    setConversationId(null);
    setMessages([]);
    setSuggestions([]);
    setConfirmClear(false);
    inputRef.current?.focus();
  }

  async function clearActiveConversation() {
    if (!conversationId) {
      startNewChat();
      return;
    }
    const res = await fetch(
      `/api/assistant/chat?conversationId=${encodeURIComponent(conversationId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      startNewChat();
    }
  }

  async function copyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  async function sendPrompt(promptOverride?: string, regenerateMessageId?: string) {
    const text = (promptOverride ?? inputText).trim();
    if (!text || streaming) return;

    if (!promptOverride) {
      setInputText("");
    }
    setSuggestions([]);

    const tempUserId = `u-${messages.length + 1}`;
    const tempAstId = `a-${messages.length + 2}`;

    setMessages((prev) => [
      ...prev.filter((m) => m.role !== "error"),
      ...(regenerateMessageId ? [] : [{ id: tempUserId, role: "user" as const, content: text }]),
      {
        id: tempAstId,
        role: "assistant",
        content: "",
        model: providers.find((p) => p.id === selectedModelId)?.model,
      },
    ]);

    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: conversationId ?? undefined,
          message: text,
          currentPath: pathname,
          modelSelection: selectedModelId || undefined,
          regenerateFromMessageId: regenerateMessageId,
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => ({}));
        const errMessage =
          errJson.error ||
          (res.status === 401
            ? "Please sign in to chat with SkillBridge AI."
            : "The response could not be completed.");
        if (!promptOverride) setInputText(text);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempAstId),
          {
            id: `err-${tempAstId}`,
            role: "error",
            content: errMessage,
            retryPrompt: res.status === 401 ? undefined : text,
          },
        ]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "message";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const rawData = line.slice(5).trim();
            if (!rawData) continue;
            const payload = JSON.parse(rawData) as Record<string, unknown>;

            if (currentEvent === "meta") {
              if (typeof payload.conversationId === "string") {
                setConversationId(payload.conversationId);
              }
            } else if (currentEvent === "delta") {
              const deltaText = String(payload.text || "");
              const mdl = typeof payload.model === "string" ? payload.model : undefined;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAstId
                    ? { ...m, content: m.content + deltaText, model: mdl ?? m.model }
                    : m
                )
              );
            } else if (currentEvent === "suggestions") {
              if (Array.isArray(payload.suggestions)) {
                setSuggestions(payload.suggestions.map(String));
              }
            } else if (currentEvent === "done") {
              const realId =
                typeof payload.assistantMessageId === "string"
                  ? payload.assistantMessageId
                  : tempAstId;
              setMessages((prev) =>
                prev.map((m) => (m.id === tempAstId ? { ...m, id: realId } : m))
              );
              if (!isOpen) setHasUnread(true);
            } else if (currentEvent === "error") {
              const errMsg = String(payload.error || "The response could not be completed.");
              if (!promptOverride) setInputText(text);
              setMessages((prev) => [
                ...prev.map((m) =>
                  m.id === tempAstId && m.content.trim().length > 0
                    ? { ...m, status: "INTERRUPTED" }
                    : m
                ).filter((m) => !(m.id === tempAstId && m.content.trim().length === 0)),
                {
                  id: `err-${tempAstId}`,
                  role: "error",
                  content: errMsg,
                  retryPrompt: text,
                },
              ]);
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        return;
      }
      if (!promptOverride) setInputText(text);
      setMessages((prev) => [
        ...prev.filter((m) => !(m.id === tempAstId && !m.content)),
        {
          id: `err-${tempAstId}`,
          role: "error",
          content: "Network interrupted while streaming AI response. Your typed text was preserved.",
          retryPrompt: text,
        },
      ]);
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  if (hideWidget) return null;

  const activeProviderObj = providers.find((p) => p.id === selectedModelId) ?? providers[0];
  const providerReady = providers.length > 0;

  return (
    <div className="fixed z-40 bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 sm:bottom-6 sm:right-6 flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)]">
      {/* Expandable Chat Drawer */}
      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="SkillBridge AI Floating Assistant"
          className={`flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl transition-all ${
            isMaximized
              ? "fixed inset-2 sm:inset-auto sm:bottom-24 sm:right-6 sm:w-[min(640px,calc(100vw-3rem))] sm:h-[min(78dvh,760px)]"
              : "fixed inset-2 sm:inset-auto sm:relative w-[calc(100vw-1rem)] sm:w-[410px] h-[calc(100dvh-1rem)] sm:h-[560px]"
          }`}
        >
          {/* Header */}
          <header className="flex items-center justify-between gap-2 border-b border-border bg-secondary/40 px-3.5 py-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0">
                <SkillBridgeBotMascot size={32} active={streaming} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold truncate">SkillBridge AI</span>
                  <span
                    title={providerReady ? "AI Provider Configured" : "AI Setup Required"}
                    className={`h-2 w-2 rounded-full ${
                      providerReady ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                </div>
                {providers.length > 0 ? (
                  <select
                    aria-label="Select verified AI model"
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    disabled={streaming}
                    className="mt-0.5 max-w-[175px] truncate rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400">
                    AI setup required on server
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={startNewChat}
                title="New conversation"
                aria-label="Start new conversation"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>

              {messages.length > 0 && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMaximized((m) => !m)}
                title={isMaximized ? "Restore size" : "Maximize"}
                aria-label={isMaximized ? "Restore chat window size" : "Maximize chat window"}
                className="hidden sm:inline-flex rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                {isMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={closePanel}
                title="Minimize"
                aria-label="Minimize assistant"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={closePanel}
                title="Close (Esc)"
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {confirmClear && (
            <div className="flex items-center justify-between gap-2 bg-rose-500/10 border-b border-rose-500/30 px-3.5 py-2 text-xs">
              <span className="text-rose-700 dark:text-rose-300 font-medium">
                Delete this saved conversation?
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={clearActiveConversation}
                  className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded border border-border px-2.5 py-1 text-[11px]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Body / Message Thread */}
          <div
            aria-live="polite"
            className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 space-y-3.5 text-xs sm:text-sm"
          >
            {loadingInit ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-10 w-3/4 rounded-xl bg-secondary" />
                <div className="h-16 w-5/6 rounded-xl bg-secondary/60" />
              </div>
            ) : authenticated === false ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-2.5">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-emerald-500" />
                    Welcome to SkillBridge AI
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Sign in to chat with live AI models, save conversation history, analyze skill gaps, and get tailored roadmap guidance.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-95"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>

                {pageGuide?.authorizedLinks && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                      Quick Platform Links
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {pageGuide.authorizedLinks.map((lnk) => (
                        <Link
                          key={lnk.href}
                          href={lnk.href}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-muted"
                        >
                          {lnk.label}
                          <ChevronRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-secondary/35 p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold">
                    Context: {pageGuide?.sectionName || "SkillBridge Workspace"}
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ask coding questions, interpret skill gaps, explore roadmap tasks, or navigate features securely using{" "}
                    <span className="font-mono text-foreground">
                      {activeProviderObj?.label || "configured AI"}
                    </span>
                    .
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                    Suggested Prompts
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {(pageGuide?.quickPrompts || []).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendPrompt(q)}
                        disabled={!providerReady || streaming}
                        className="text-left rounded-xl border border-border bg-background/70 px-3 py-2 text-xs hover:border-primary/50 hover:bg-secondary/50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === "error") {
                  return (
                    <div
                      key={msg.id}
                      role="alert"
                      className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs space-y-2"
                    >
                      <p className="flex items-start gap-2 text-destructive font-medium">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{msg.content}</span>
                      </p>
                      {msg.retryPrompt && (
                        <button
                          type="button"
                          onClick={() => sendPrompt(msg.retryPrompt)}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold hover:bg-muted cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}
                    </div>
                  );
                }

                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"} gap-1`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] ${
                        isUser
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-secondary/65 border border-border text-foreground rounded-bl-sm"
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      ) : msg.content ? (
                        <MarkdownMessage content={msg.content} />
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                          Thinking...
                        </span>
                      )}
                    </div>

                    {!isUser && msg.content && (
                      <div className="flex items-center gap-2 px-1 text-[10px] text-muted-foreground">
                        {msg.model && <span className="font-mono">{msg.model}</span>}
                        <button
                          type="button"
                          onClick={() => copyMessage(msg.id, msg.content)}
                          aria-label="Copy response"
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {suggestions.length > 0 && !streaming && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => sendPrompt(s)}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] hover:border-primary/50 hover:bg-secondary/60 transition-colors cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input Composer */}
          {authenticated !== false && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt();
              }}
              className="border-t border-border bg-background/80 p-2.5 shrink-0 space-y-1.5"
            >
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendPrompt();
                    }
                  }}
                  placeholder={
                    providerReady
                      ? "Ask SkillBridge AI anything... (Enter to send)"
                      : "AI setup required on server"
                  }
                  disabled={!providerReady || streaming}
                  aria-label="Message SkillBridge AI"
                  className="flex-1 resize-none rounded-xl border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring max-h-28"
                />

                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    aria-label="Stop generating"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive text-destructive-foreground hover:opacity-90 cursor-pointer"
                  >
                    <Square className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!providerReady || !inputText.trim()}
                    aria-label="Send message"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:opacity-95 disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
                <span>AI responses may need verification against your real records.</span>
                <Link
                  href="/dashboard/assistant"
                  className="text-primary hover:underline font-medium shrink-0"
                >
                  Full View →
                </Link>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Subtle Dismissible Greeting Tooltip + Floating Mascot Launcher */}
      {!isOpen && (
        <div className="flex items-center gap-2.5">
          {showGreeting && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur px-3.5 py-1.5 text-xs shadow-lg">
              <button
                type="button"
                onClick={openPanel}
                className="font-medium text-foreground hover:text-primary cursor-pointer"
              >
                Need career or coding help? Ask SkillBridge AI
              </button>
              <button
                type="button"
                onClick={() => setShowGreeting(false)}
                aria-label="Dismiss assistant tooltip"
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            ref={launcherRef}
            type="button"
            onClick={openPanel}
            aria-label="Open SkillBridge AI Assistant"
            aria-expanded={isOpen}
            className="group relative flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card shadow-xl hover:scale-105 hover:border-primary/60 transition-transform focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <SkillBridgeBotMascot size={46} active={streaming} />
            <span
              aria-hidden="true"
              className={`absolute top-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-card ${
                hasUnread
                  ? "bg-cyan-400"
                  : providerReady
                  ? "bg-emerald-500"
                  : "bg-amber-500"
              }`}
            />
          </button>
        </div>
      )}
    </div>
  );
}
