"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import type {
  AvailableAIProviderModel,
  PageGuideContext,
} from "@/lib/assistant/floating-logic";
import { SkillBridgeBotMascot } from "./SkillBridgeBotMascot";
import type { ConversationSummaryItem, FloatingMessage } from "./FloatingAssistantPanel";

const LazyFloatingAssistantPanel = dynamic(
  () => import("./FloatingAssistantPanel"),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading SkillBridge AI Assistant"
        className="fixed inset-2 sm:inset-auto sm:relative w-[calc(100vw-1rem)] sm:w-[416px] h-[calc(100dvh-1rem)] sm:h-[580px] rounded-2xl border border-border bg-card shadow-2xl p-4 space-y-3 animate-pulse"
      >
        <div className="h-10 rounded-xl bg-secondary" />
        <div className="h-24 rounded-xl bg-secondary/60" />
        <div className="h-16 w-4/5 rounded-xl bg-secondary/50" />
      </div>
    ),
  }
);

interface FloatingInitResponse {
  authenticated: boolean;
  user?: { id: string; name: string };
  providers: AvailableAIProviderModel[];
  pageGuide: PageGuideContext;
  dbAvailable?: boolean;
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
  conversations: ConversationSummaryItem[];
  nextCursor?: string | null;
}

const TOOLTIP_DISMISSED_KEY = "sb_floating_tooltip_dismissed";

export default function FloatingAIAssistant() {
  const pathname = usePathname() || "/";
  const hideWidget = pathname.startsWith("/dashboard/assistant");

  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  const [loadingInit, setLoadingInit] = useState(true);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [dbAvailable, setDbAvailable] = useState(true);
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [providers, setProviders] = useState<AvailableAIProviderModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [pageGuide, setPageGuide] = useState<PageGuideContext | null>(null);

  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<FloatingMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");
  const [streaming, setStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const sendingLockRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Show greeting tooltip once per session without interrupting on every navigation
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const dismissed = sessionStorage.getItem(TOOLTIP_DISMISSED_KEY);
        if (!dismissed) {
          setShowGreeting(true);
        }
      } catch {
        setShowGreeting(true);
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, []);

  // Lock background scrolling on narrow mobile viewports when chat sheet is open
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const isNarrow = window.innerWidth < 640;
    if (!isNarrow) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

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
        setDbAvailable(json.dbAvailable !== false);
        setProviders(json.providers || []);
        setPageGuide(json.pageGuide || null);
        setConversations(json.conversations || []);
        setNextCursor(json.nextCursor ?? null);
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
        setTimeout(() => launcherRef.current?.focus(), 40);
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

  function dismissGreeting() {
    setShowGreeting(false);
    try {
      sessionStorage.setItem(TOOLTIP_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage failures
    }
  }

  function openPanel() {
    setIsOpen(true);
    setHasUnread(false);
    dismissGreeting();
    setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
  }

  function minimizePanel() {
    setIsOpen(false);
    setTimeout(() => {
      launcherRef.current?.focus();
    }, 50);
  }

  function closePanel() {
    abortRef.current?.abort();
    setIsOpen(false);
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
    inputRef.current?.focus();
  }

  async function clearActiveConversation() {
    if (!authenticated || !conversationId) {
      startNewChat();
      return;
    }
    const res = await fetch(
      `/api/assistant/chat?conversationId=${encodeURIComponent(conversationId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      startNewChat();
    }
  }

  async function selectConversation(id: string) {
    if (streaming) return;
    const params = new URLSearchParams({ path: pathname, conversationId: id });
    const res = await fetch(`/api/assistant/chat?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = (await res.json()) as FloatingInitResponse;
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
      setSuggestions([]);
    }
  }

  async function loadMoreConversations() {
    if (!nextCursor) return;
    const params = new URLSearchParams({ path: pathname, cursor: nextCursor });
    const res = await fetch(`/api/assistant/chat?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = (await res.json()) as FloatingInitResponse;
    setConversations((prev) => [...prev, ...(json.conversations || [])]);
    setNextCursor(json.nextCursor ?? null);
  }

  async function sendPrompt(
    promptOverride?: string,
    regenerateMessageId?: string,
    forceTempMode?: boolean
  ) {
    const text = (promptOverride ?? inputText).trim();
    if (!text || streaming || sendingLockRef.current) return;
    sendingLockRef.current = true;

    if (!promptOverride) {
      setInputText("");
    }
    setSuggestions([]);

    const tempUserId = `u-${Date.now()}`;
    const tempAstId = `a-${Date.now() + 1}`;

    const isGuestSession = authenticated === false;
    const guestHistory = isGuestSession
      ? messages
          .filter(
            (m): m is FloatingMessage & { role: "user" | "assistant" } =>
              (m.role === "user" || m.role === "assistant") &&
              Boolean(m.content?.trim()) &&
              m.id !== regenerateMessageId
          )
          .slice(-8)
          .map((m) => ({
            role: m.role,
            content: m.content.slice(0, 3000),
          }))
      : [];

    setMessages((prev) => {
      const cleaned = prev.filter((m) => m.role !== "error");
      if (regenerateMessageId) {
        const idx = cleaned.findIndex((m) => m.id === regenerateMessageId);
        const base = idx >= 0 ? cleaned.slice(0, idx) : cleaned;
        return [
          ...base,
          {
            id: tempAstId,
            role: "assistant",
            content: "",
            model: providers.find((p) => p.id === selectedModelId)?.label,
          },
        ];
      }
      return [
        ...cleaned,
        { id: tempUserId, role: "user", content: text },
        {
          id: tempAstId,
          role: "assistant",
          content: "",
          model: providers.find((p) => p.id === selectedModelId)?.label,
        },
      ];
    });

    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const endpoint = isGuestSession ? "/api/assistant/guest" : "/api/assistant/chat";
      const payloadBody = isGuestSession
        ? {
            message: text,
            history: guestHistory,
            currentPath: pathname,
            modelSelection: selectedModelId || undefined,
          }
        : {
            conversationId: conversationId ?? undefined,
            message: text,
            currentPath: pathname,
            modelSelection: selectedModelId || undefined,
            regenerateFromMessageId: regenerateMessageId,
            temporaryMode: forceTempMode ?? temporaryMode,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payloadBody),
      });

      if (!res.ok || !res.body) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
          temporaryModeAvailable?: boolean;
        };
        if (errJson.code === "DATABASE_UNAVAILABLE") {
          setDbAvailable(false);
        }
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
            temporaryModeAvailable: errJson.temporaryModeAvailable,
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
                const cid = payload.conversationId;
                setConversationId(cid);
                setConversations((prev) =>
                  prev.some((c) => c.id === cid)
                    ? prev
                    : [{ id: cid, title: text.slice(0, 48) }, ...prev]
                );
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
                prev.map((m) =>
                  m.id === tempAstId ? { ...m, id: realId, status: "COMPLETED" } : m
                )
              );
              if (!isOpenRef.current) setHasUnread(true);
            } else if (currentEvent === "error") {
              const errMsg = String(payload.error || "The response could not be completed.");
              if (!promptOverride) setInputText(text);
              setMessages((prev) => [
                ...prev
                  .map((m) =>
                    m.id === tempAstId && m.content.trim().length > 0
                      ? { ...m, status: "INTERRUPTED" }
                      : m
                  )
                  .filter((m) => !(m.id === tempAstId && m.content.trim().length === 0)),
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
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === tempAstId && m.content.trim().length > 0
                ? { ...m, status: "INTERRUPTED" }
                : m
            )
            .filter((m) => !(m.id === tempAstId && m.content.trim().length === 0))
        );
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
      sendingLockRef.current = false;
    }
  }

  if (hideWidget) return null;

  const providerReady = providers.length > 0;

  return (
    <div className="fixed z-40 bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] sm:bottom-6 sm:right-6 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)]">
      {isOpen && (
        <LazyFloatingAssistantPanel
          isMaximized={isMaximized}
          onToggleMaximize={() => setIsMaximized((m) => !m)}
          onMinimize={minimizePanel}
          onClose={closePanel}
          onNewChat={startNewChat}
          onClearConversation={clearActiveConversation}
          onSelectConversation={selectConversation}
          onLoadMoreConversations={loadMoreConversations}
          hasMoreConversations={Boolean(nextCursor)}
          conversations={conversations}
          conversationId={conversationId}
          loadingInit={loadingInit}
          authenticated={authenticated}
          dbAvailable={dbAvailable}
          temporaryMode={temporaryMode}
          onEnableTemporaryMode={() => setTemporaryMode(true)}
          providers={providers}
          selectedModelId={selectedModelId}
          onSelectModelId={setSelectedModelId}
          pageGuide={pageGuide}
          messages={messages}
          suggestions={suggestions}
          inputText={inputText}
          onInputChange={setInputText}
          streaming={streaming}
          onSendPrompt={sendPrompt}
          onStopStreaming={() => abortRef.current?.abort()}
          inputRef={inputRef}
          bottomRef={bottomRef}
        />
      )}

      {!isOpen && (
        <div className="flex items-center gap-2.5">
          {showGreeting && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-card/95 backdrop-blur px-3.5 py-1.5 text-xs shadow-lg animate-fade-up">
              <button
                type="button"
                onClick={openPanel}
                className="font-medium text-foreground hover:text-primary cursor-pointer"
              >
                Need career or coding help? Ask SkillBridge AI
              </button>
              <button
                type="button"
                onClick={dismissGreeting}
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
            className="sb-bot-launcher group relative flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-gradient-to-br from-emerald-500/20 via-card to-cyan-500/20 shadow-[0_8px_30px_rgba(16,185,129,0.28)] hover:scale-110 hover:border-emerald-400 hover:shadow-[0_0_32px_rgba(16,185,129,0.55)] transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring cursor-pointer overflow-visible"
          >
            <span
              aria-hidden="true"
              className="sb-bot-halo pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-emerald-400/25 via-teal-300/20 to-cyan-400/25 blur-md opacity-75 group-hover:opacity-100 group-hover:blur-lg transition-all duration-300"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
            >
              <span className="sb-bot-shine block h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
            </span>
            <span className="relative z-10">
              <SkillBridgeBotMascot
                size={50}
                active={streaming}
                mood={streaming ? "thinking" : "idle"}
              />
            </span>
            <span
              aria-hidden="true"
              className={`absolute top-0.5 right-0.5 z-20 h-3.5 w-3.5 rounded-full border-2 border-card ${
                hasUnread
                  ? "bg-cyan-400 animate-pulse"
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
