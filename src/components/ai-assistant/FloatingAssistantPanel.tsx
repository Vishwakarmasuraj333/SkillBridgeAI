"use client";

import React, { useState } from "react";
import Link from "next/link";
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
  History,
  Database,
} from "lucide-react";
import { MarkdownMessage } from "@/components/assistant/MarkdownMessage";
import type {
  AvailableAIProviderModel,
  PageGuideContext,
} from "@/lib/assistant/floating-logic";
import { SkillBridgeBotMascot } from "./SkillBridgeBotMascot";

export interface FloatingMessage {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  model?: string;
  status?: string;
  retryPrompt?: string;
  temporaryModeAvailable?: boolean;
}

export interface ConversationSummaryItem {
  id: string;
  title: string;
  lastMessageAt?: string;
}

interface FloatingAssistantPanelProps {
  isMaximized: boolean;
  onToggleMaximize: () => void;
  onMinimize: () => void;
  onClose: () => void;
  onNewChat: () => void;
  onClearConversation: () => Promise<void>;
  onSelectConversation: (id: string) => Promise<void>;
  onLoadMoreConversations: () => Promise<void>;
  hasMoreConversations: boolean;
  conversations: ConversationSummaryItem[];
  conversationId: string | null;
  loadingInit: boolean;
  authenticated: boolean | null;
  dbAvailable: boolean;
  temporaryMode: boolean;
  onEnableTemporaryMode: () => void;
  providers: AvailableAIProviderModel[];
  selectedModelId: string;
  onSelectModelId: (id: string) => void;
  pageGuide: PageGuideContext | null;
  messages: FloatingMessage[];
  suggestions: string[];
  inputText: string;
  onInputChange: (val: string) => void;
  streaming: boolean;
  onSendPrompt: (
    promptOverride?: string,
    regenerateMessageId?: string,
    forceTempMode?: boolean
  ) => void;
  onStopStreaming: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  bottomRef: React.RefObject<HTMLDivElement | null>;
}

export default function FloatingAssistantPanel({
  isMaximized,
  onToggleMaximize,
  onMinimize,
  onClose,
  onNewChat,
  onClearConversation,
  onSelectConversation,
  onLoadMoreConversations,
  hasMoreConversations,
  conversations,
  conversationId,
  loadingInit,
  authenticated,
  dbAvailable,
  temporaryMode,
  onEnableTemporaryMode,
  providers,
  selectedModelId,
  onSelectModelId,
  pageGuide,
  messages,
  suggestions,
  inputText,
  onInputChange,
  streaming,
  onSendPrompt,
  onStopStreaming,
  inputRef,
  bottomRef,
}: FloatingAssistantPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeProviderObj = providers.find((p) => p.id === selectedModelId) ?? providers[0];
  const providerReady = providers.length > 0;
  const hasError = messages.some((m) => m.role === "error");

  async function copyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  // Find the preceding user message for a given assistant message index (for Regenerate)
  function getPrecedingUserText(assistantIndex: number): string | undefined {
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i]?.role === "user") return messages[i].content;
    }
    return undefined;
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label="SkillBridge AI Floating Assistant"
      className={`animate-zoom-in flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl transition-all ${
        isMaximized
          ? "fixed inset-2 sm:inset-auto sm:bottom-24 sm:right-6 sm:w-[min(660px,calc(100vw-3rem))] sm:h-[min(80dvh,760px)]"
          : "fixed inset-2 sm:inset-auto sm:relative w-[calc(100vw-1rem)] sm:w-[416px] h-[calc(100dvh-1rem)] sm:h-[580px] max-h-[calc(100dvh-1rem)]"
      }`}
    >
      {/* Header */}
      <header className="relative flex items-center justify-between gap-2 border-b border-border bg-secondary/45 px-3.5 py-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="shrink-0">
            <SkillBridgeBotMascot
              size={34}
              active={streaming}
              mood={streaming ? "thinking" : hasError ? "error" : "idle"}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold tracking-tight truncate">
                SkillBridge<span className="text-primary">AI</span>
              </span>
              <span
                title={providerReady ? "AI Provider Configured" : "AI Setup Required"}
                className={`h-2 w-2 rounded-full ${
                  providerReady ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {temporaryMode && (
                <span className="rounded px-1.5 py-0.5 text-[9px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                  Temporary
                </span>
              )}
            </div>
            {providers.length > 0 ? (
              <select
                aria-label="Select verified AI model"
                value={selectedModelId}
                onChange={(e) => onSelectModelId(e.target.value)}
                disabled={streaming}
                className="mt-0.5 max-w-[180px] truncate rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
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

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {authenticated && (
            <button
              type="button"
              onClick={() => setHistoryOpen((h) => !h)}
              title="Recent conversations"
              aria-label="Toggle recent conversations"
              aria-expanded={historyOpen}
              className={`rounded-lg p-2 sm:p-1.5 hover:bg-muted hover:text-foreground cursor-pointer ${
                historyOpen ? "bg-muted text-foreground" : "text-muted-foreground"
              }`}
            >
              <History className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setHistoryOpen(false);
              setConfirmClear(false);
              onNewChat();
            }}
            title="New conversation"
            aria-label="Start new conversation"
            className="rounded-lg p-2 sm:p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>

          {messages.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="rounded-lg p-2 sm:p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMaximize}
            title={isMaximized ? "Restore size" : "Maximize"}
            aria-label={isMaximized ? "Restore chat window size" : "Maximize chat window"}
            className="hidden sm:inline-flex rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            {isMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onMinimize}
            title="Minimize"
            aria-label="Minimize assistant"
            className="rounded-lg p-2 sm:p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              setHistoryOpen(false);
              onClose();
            }}
            title="Close (Esc)"
            aria-label="Close assistant"
            className="rounded-lg p-2 sm:p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Recent Conversations Drawer */}
      {historyOpen && authenticated && (
        <div className="border-b border-border bg-secondary/25 px-3.5 py-2.5 max-h-48 overflow-y-auto space-y-1.5 shrink-0">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Recent Conversations</span>
            <Link href="/dashboard/assistant" className="text-primary hover:underline">
              Manage all →
            </Link>
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-muted-foreground py-1">No saved conversations yet.</p>
          ) : (
            <div className="space-y-1">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={streaming}
                  onClick={async () => {
                    await onSelectConversation(c.id);
                    setHistoryOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs truncate transition-colors cursor-pointer ${
                    c.id === conversationId
                      ? "bg-primary/15 text-foreground font-semibold border border-primary/30"
                      : "hover:bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {c.title}
                </button>
              ))}
              {hasMoreConversations && (
                <button
                  type="button"
                  onClick={onLoadMoreConversations}
                  className="w-full text-center py-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  Load older conversations
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Database Unavailable Honest Banner */}
      {!dbAvailable && (
        <div className="flex items-center justify-between gap-2 bg-amber-500/10 border-b border-amber-500/30 px-3.5 py-2 text-[11px] shrink-0">
          <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>
              {temporaryMode
                ? "Temporary session active (messages are not permanently saved)."
                : "Database unavailable — chat history cannot be saved right now."}
            </span>
          </span>
          {!temporaryMode && (
            <button
              type="button"
              onClick={onEnableTemporaryMode}
              className="shrink-0 rounded-md bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
            >
              Temp Mode
            </button>
          )}
        </div>
      )}

      {/* Confirm Clear Bar */}
      {confirmClear && (
        <div className="flex items-center justify-between gap-2 bg-rose-500/10 border-b border-rose-500/30 px-3.5 py-2 text-xs shrink-0">
          <span className="text-rose-700 dark:text-rose-300 font-medium">
            Delete this saved conversation?
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={async () => {
                await onClearConversation();
                setConfirmClear(false);
              }}
              className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded border border-border px-2.5 py-1 text-[11px] cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs hover:bg-muted"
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

            {pageGuide?.authorizedLinks && pageGuide.authorizedLinks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pageGuide.authorizedLinks.map((lnk) => (
                  <Link
                    key={lnk.href}
                    href={lnk.href}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/60 px-2.5 py-1 text-[11px] font-medium hover:border-primary/50 hover:bg-muted"
                  >
                    {lnk.label}
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Suggested Prompts
              </p>
              <div className="flex flex-col gap-1.5">
                {(pageGuide?.quickPrompts || []).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onSendPrompt(q)}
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
          messages.map((msg, idx) => {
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
                  <div className="flex flex-wrap gap-2">
                    {msg.retryPrompt && (
                      <button
                        type="button"
                        onClick={() => onSendPrompt(msg.retryPrompt)}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold hover:bg-muted cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Retry
                      </button>
                    )}
                    {msg.temporaryModeAvailable && msg.retryPrompt && (
                      <button
                        type="button"
                        onClick={() => {
                          onEnableTemporaryMode();
                          onSendPrompt(msg.retryPrompt, undefined, true);
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        <Database className="h-3 w-3" />
                        Retry in Temporary Mode
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            const isUser = msg.role === "user";
            const isLastAssistant = !isUser && idx === messages.length - 1;
            const prevUserText = !isUser ? getPrecedingUserText(idx) : undefined;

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
                    <>
                      <MarkdownMessage content={msg.content} />
                      {msg.status === "INTERRUPTED" && (
                        <p className="mt-1.5 text-[10px] font-mono text-amber-500">
                          Generation stopped before completion.
                        </p>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                      <span className="h-2 w-2 rounded-full bg-primary animate-pulse [animation-delay:150ms]" />
                      <span className="h-2 w-2 rounded-full bg-primary animate-pulse [animation-delay:300ms]" />
                      <span>Thinking...</span>
                    </span>
                  )}
                </div>

                {!isUser && msg.content && (!streaming || !isLastAssistant) && (
                  <div className="flex items-center gap-2.5 px-1 text-[10px] text-muted-foreground">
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
                      <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                    </button>
                    {isLastAssistant && prevUserText && !msg.id.startsWith("a-") && (
                      <button
                        type="button"
                        onClick={() => onSendPrompt(prevUserText, msg.id)}
                        disabled={!providerReady || streaming}
                        aria-label="Regenerate response"
                        className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Regenerate</span>
                      </button>
                    )}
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
                onClick={() => onSendPrompt(s)}
                className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] hover:border-primary/50 hover:bg-secondary/60 transition-colors cursor-pointer text-left"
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
            onSendPrompt();
          }}
          className="border-t border-border bg-background/85 p-2.5 shrink-0 space-y-1.5"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSendPrompt();
                }
              }}
              placeholder={
                providerReady
                  ? "Ask SkillBridge AI anything... (Enter to send)"
                  : "AI setup required on server"
              }
              disabled={!providerReady || streaming}
              aria-label="Message SkillBridge AI"
              className="flex-1 resize-none rounded-xl border border-input bg-card px-3 py-2 text-xs sm:text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring max-h-28"
            />

            {streaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Stop generating"
                className="inline-flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-destructive text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!providerReady || !inputText.trim()}
                aria-label="Send message"
                className="inline-flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:opacity-95 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
            <span>AI responses may need verification against your records.</span>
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
  );
}
