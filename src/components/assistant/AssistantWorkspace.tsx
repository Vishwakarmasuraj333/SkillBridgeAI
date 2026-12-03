"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Send,
  Square,
  Paperclip,
  Copy,
  Check,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Pencil,
  Trash2,
  Pin,
  Archive,
  X,
  PanelLeft,
  AlertCircle,
  Wrench,
  FileText,
  GitBranch,
  FlaskConical,
  Code2,
  GraduationCap,
  Loader2,
  Eraser,
  ImagePlus,
  Download,
  Sparkles,
} from "lucide-react";
import { SkillBridgeMark } from "@/components/brand/SkillBridgeLogo";
import { MarkdownMessage, downloadSvgAsPng, downloadSvgFile } from "./MarkdownMessage";

interface ConversationSummary {
  id: string;
  title: string;
  isPinned: boolean;
  archivedAt: string | null;
  lastMessageAt: string;
  _count?: { messages: number };
}

interface AttachmentPayload {
  name: string;
  mimeType: string;
  sizeBytes: number;
  extractedChars: number;
  content: string;
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: string;
  model?: string | null;
  tokenUsage?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number } | null;
  attachmentsMeta?: Array<{ name: string; sizeBytes: number }> | null;
  toolResults?: { tool: string; summary: string; dashboardLink?: string } | null;
  errorMessage?: string | null;
  createdAt: string;
  feedback?: { rating: "UP" | "DOWN" } | null;
}

interface GeneratedVisualItem {
  id: string;
  title: string;
  style: string;
  mode: "raster" | "vector";
  dataUrl: string;
  svg?: string;
  modelUsed: string;
  createdAt: string;
}

const WELCOME_SUGGESTIONS = [
  {
    icon: GitBranch,
    title: "Architecture & Flow Diagram",
    prompt: "Design a production Next.js + MySQL + AI streaming architecture with a Mermaid flowchart diagram and a component comparison table.",
  },
  {
    icon: Code2,
    title: "Comparison Table & Code",
    prompt: "Compare REST vs GraphQL vs tRPC in a clear Markdown table and provide a clean TypeScript Route Handler example with error handling.",
  },
  {
    icon: GraduationCap,
    title: "Technical interview prep",
    prompt: "Ask me 3 progressive full-stack interview questions covering REST APIs, SQL indexing, and authentication security.",
  },
  {
    icon: FlaskConical,
    title: "ML Evaluation Table & Flow",
    prompt: "Compare Precision, Recall, F1, and PR-AUC in a structured table and draw a Mermaid ML evaluation pipeline diagram.",
  },
];

const MAX_MESSAGE_CHARS = 12000;

export function AssistantWorkspace({
  userName,
  geminiConfigured,
  initialConversationId,
}: {
  userName: string;
  geminiConfigured: boolean;
  initialConversationId?: string;
}) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Rename / Delete / Clear states
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleVal, setEditingTitleVal] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Edit previous user message state
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState("");

  // SkillBridge Tool quick-picker
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const [selectedToolAction, setSelectedToolAction] = useState<{
    label: string;
    payload: Record<string, unknown>;
  } | null>(null);

  // Generated Visuals / Images state
  const [generatedVisuals, setGeneratedVisuals] = useState<GeneratedVisualItem[]>([]);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageStyle, setImageStyle] = useState<"architecture" | "diagram" | "infographic" | "illustration">("architecture");
  const [generatingImage, setGeneratingImage] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const sendingLockRef = useRef(false);
  const streamStatsRef = useRef<{
    receivedMeta: boolean;
    receivedDelta: boolean;
    serverAssistantId: string | null;
  }>({ receivedMeta: false, receivedDelta: false, serverAssistantId: null });
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());
      if (showArchived) qs.set("archived", "true");
      const res = await fetch(`/api/assistant/conversations?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setConversations(data.conversations || []);
      }
    } catch {
      // Ignore sidebar load errors
    }
  }, [searchQuery, showArchived]);

  const loadConversation = useCallback(async (id: string) => {
    setLoadingConv(true);
    setErrorBanner("");
    try {
      const res = await fetch(`/api/assistant/conversations/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load conversation.");
      setMessages(data.messages || []);
      setActiveId(id);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load chat.");
    } finally {
      setLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (searchQuery.trim()) qs.set("q", searchQuery.trim());
    if (showArchived) qs.set("archived", "true");

    fetch(`/api/assistant/conversations?${qs.toString()}`)
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (active && ok) setConversations(d.conversations || []);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [searchQuery, showArchived]);

  useEffect(() => {
    if (!initialConversationId) return;
    let active = true;
    fetch(`/api/assistant/conversations/${initialConversationId}`)
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!active) return;
        if (ok) {
          setMessages(d.messages || []);
          setActiveId(initialConversationId);
        } else {
          setErrorBanner(d.error || "Unable to load conversation.");
        }
      })
      .catch(() => {
        if (active) setErrorBanner("Failed to load chat.");
      });
    return () => {
      active = false;
    };
  }, [initialConversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, streaming, scrollToBottom]);

  const createConversation = async (title?: string): Promise<string> => {
    const res = await fetch("/api/assistant/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(title ? { title } : {}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to create conversation.");
    await fetchConversations();
    return data.conversation.id as string;
  };

  const handleNewChat = () => {
    if (streaming) return;
    setActiveId(null);
    setMessages([]);
    setErrorBanner("");
    setSelectedToolAction(null);
    setMobileSidebarOpen(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/dashboard/assistant");
    }
  };

  const handleSelectConversation = (id: string) => {
    if (streaming) return;
    setMobileSidebarOpen(false);
    loadConversation(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/dashboard/assistant/${id}`);
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (attachments.length >= 3) {
      setErrorBanner("Maximum 3 attachments per message.");
      return;
    }

    setUploadingFile(true);
    setErrorBanner("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/assistant/attachments/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process attachment.");
      setAttachments((prev) => [...prev, data.attachment]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Attachment error.");
    } finally {
      setUploadingFile(false);
    }
  };

  const consumeSseStream = async (
    response: Response,
    optimisticAssistantId: string
  ) => {
    if (!response.body) {
      throw new Error("Streaming response body was empty.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let currentTargetId = optimisticAssistantId;
    streamStatsRef.current = {
      receivedMeta: false,
      receivedDelta: false,
      serverAssistantId: null,
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split("\n\n");
      buffer = frames.pop() || "";

      for (const frame of frames) {
        const lines = frame.split("\n");
        let eventName = "message";
        let dataLine = "";
        for (const line of lines) {
          if (line.startsWith(":")) continue;
          if (line.startsWith("event:")) eventName = line.slice(6).trim();
          if (line.startsWith("data:")) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const payload = JSON.parse(dataLine);
        const activeTargetId = currentTargetId;

        if (eventName === "meta") {
          const serverAssistantId = payload.assistantMessageId as string;
          currentTargetId = serverAssistantId;
          streamStatsRef.current.receivedMeta = true;
          streamStatsRef.current.serverAssistantId = serverAssistantId;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === optimisticAssistantId || m.id === activeTargetId
                ? {
                    ...m,
                    id: serverAssistantId,
                    toolResults: payload.toolResult || m.toolResults,
                  }
                : m
            )
          );
        } else if (eventName === "delta") {
          const deltaText = String(payload.text || "");
          streamStatsRef.current.receivedDelta = true;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === activeTargetId || m.id === optimisticAssistantId
                ? { ...m, content: m.content + deltaText, model: payload.model }
                : m
            )
          );
        } else if (eventName === "done") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === activeTargetId || m.id === optimisticAssistantId
                ? {
                    ...m,
                    status: "COMPLETED",
                    model: payload.model,
                    tokenUsage: payload.usage,
                  }
                : m
            )
          );
        } else if (eventName === "interrupted") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === activeTargetId || m.id === optimisticAssistantId
                ? { ...m, status: "INTERRUPTED" }
                : m
            )
          );
        } else if (eventName === "error") {
          const msg = String(payload.error || "Assistant generation failed.");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === activeTargetId || m.id === optimisticAssistantId
                ? { ...m, status: "FAILED", errorMessage: msg }
                : m
            )
          );
          setErrorBanner(msg);
        }
      }
    }
  };

  const handleSendMessage = async (
    overrideText?: string,
    replaceFromMessageId?: string
  ) => {
    const promptText = (overrideText ?? input).trim();
    if (!promptText || streaming || sendingLockRef.current) return;
    if (promptText.length > MAX_MESSAGE_CHARS) {
      setErrorBanner(`Message exceeds ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    sendingLockRef.current = true;
    setErrorBanner("");

    const savedDraft = input;
    const savedAttachments = [...attachments];
    const savedTool = selectedToolAction;

    try {
      let targetConversationId = activeId;
      if (!targetConversationId) {
        targetConversationId = await createConversation();
        setActiveId(targetConversationId);
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/dashboard/assistant/${targetConversationId}`);
        }
      }

      if (!overrideText) {
        setInput("");
        setAttachments([]);
        setSelectedToolAction(null);
      }

      const tempUserId = `temp-user-${crypto.randomUUID()}`;
      const tempAssistantId = `temp-assistant-${crypto.randomUUID()}`;

      setMessages((prev) => {
        const base = replaceFromMessageId
          ? prev.slice(0, prev.findIndex((m) => m.id === replaceFromMessageId))
          : prev;
        return [
          ...base,
          {
            id: tempUserId,
            role: "user",
            content: promptText,
            status: "COMPLETED",
            attachmentsMeta: savedAttachments.map((a) => ({
              name: a.name,
              sizeBytes: a.sizeBytes,
            })),
            createdAt: new Date().toISOString(),
          },
          {
            id: tempAssistantId,
            role: "assistant",
            content: "",
            status: "STREAMING",
            createdAt: new Date().toISOString(),
          },
        ];
      });

      setStreaming(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const res = await fetch(`/api/assistant/conversations/${targetConversationId}/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: promptText,
          attachments: savedAttachments,
          ...(savedTool ? { toolAction: savedTool.payload } : {}),
          ...(replaceFromMessageId ? { replaceFromMessageId } : {}),
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Request failed (${res.status})`);
      }

      await consumeSseStream(res, tempAssistantId);
      await fetchConversations();
      if (targetConversationId) {
        await loadConversation(targetConversationId);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // User stopped stream cleanly
      } else {
        const stats = streamStatsRef.current;
        const rawMsg = err instanceof Error ? err.message : "";
        const friendlyMsg =
          !rawMsg || /network error|failed to fetch|load failed/i.test(rawMsg)
            ? stats.receivedDelta
              ? "Stream interrupted mid-reply. Partial text kept below — click Regenerate to retry."
              : "Connection interrupted briefly. Please retry."
            : rawMsg;
        setErrorBanner(friendlyMsg);

        // Preserve unsent draft ONLY if server never accepted the turn
        if (!overrideText && !stats.receivedMeta) {
          setInput(savedDraft);
          setAttachments(savedAttachments);
        }

        if (stats.receivedMeta && stats.serverAssistantId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === stats.serverAssistantId
                ? {
                    ...m,
                    status: stats.receivedDelta ? "INTERRUPTED" : "FAILED",
                    errorMessage: stats.receivedDelta ? null : friendlyMsg,
                  }
                : m
            )
          );
        } else {
          setMessages((prev) => prev.filter((m) => !m.id.startsWith("temp-assistant-")));
        }
      }
    } finally {
      setStreaming(false);
      abortControllerRef.current = null;
      sendingLockRef.current = false;
    }
  };

  const handleGenerateVisual = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const promptText = imagePrompt.trim();
    if (!promptText || generatingImage) return;

    setGeneratingImage(true);
    setErrorBanner("");
    try {
      const res = await fetch("/api/assistant/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptText, style: imageStyle }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to generate visual.");
      }
      setGeneratedVisuals((prev) => [
        ...prev,
        {
          id: `vis-${Date.now()}`,
          title: json.title || promptText.slice(0, 70),
          style: imageStyle,
          mode: json.mode === "raster" ? "raster" : "vector",
          dataUrl: json.dataUrl,
          svg: json.svg,
          modelUsed: json.modelUsed || "SkillBridge AI Visual",
          createdAt: new Date().toISOString(),
        },
      ]);
      setImageModalOpen(false);
      setImagePrompt("");
      setTimeout(scrollToBottom, 80);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Visual generation failed.");
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerate = async (messageId: string) => {
    if (streaming || !activeId) return;
    setErrorBanner("");
    setStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, content: "", status: "STREAMING", errorMessage: null } : m
      )
    );

    try {
      const res = await fetch(`/api/assistant/messages/${messageId}/regenerate`, {
        method: "POST",
        signal: controller.signal,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to regenerate.");
      }
      await consumeSseStream(res, messageId);
      await loadConversation(activeId);
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setErrorBanner(err instanceof Error ? err.message : "Regenerate failed.");
      }
    } finally {
      setStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleFeedback = async (messageId: string, rating: "UP" | "DOWN") => {
    const res = await fetch(`/api/assistant/messages/${messageId}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    });
    if (res.ok) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, feedback: { rating } } : m))
      );
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => null);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleRenameConversation = async (id: string) => {
    const title = editingTitleVal.trim();
    if (!title) {
      setEditingTitleId(null);
      return;
    }
    const res = await fetch(`/api/assistant/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      setEditingTitleId(null);
      fetchConversations();
    }
  };

  const handleTogglePin = async (conv: ConversationSummary) => {
    await fetch(`/api/assistant/conversations/${conv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !conv.isPinned }),
    });
    fetchConversations();
  };

  const handleToggleArchive = async (conv: ConversationSummary) => {
    await fetch(`/api/assistant/conversations/${conv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: !conv.archivedAt }),
    });
    if (activeId === conv.id) {
      handleNewChat();
    }
    fetchConversations();
  };

  const handleDeleteConversation = async (id: string) => {
    await fetch(`/api/assistant/conversations/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    if (activeId === id) {
      handleNewChat();
    }
    fetchConversations();
  };

  const handleClearConversation = async () => {
    if (!activeId) return;
    await fetch(`/api/assistant/conversations/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearMessages: true }),
    });
    setMessages([]);
    setConfirmClearOpen(false);
    fetchConversations();
  };

  const groupedConversations = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const groups: { label: string; items: ConversationSummary[] }[] = [
      { label: "Pinned", items: [] },
      { label: "Today", items: [] },
      { label: "Yesterday", items: [] },
      { label: "Previous 30 Days", items: [] },
    ];

    for (const c of conversations) {
      if (c.isPinned) {
        groups[0].items.push(c);
        continue;
      }
      const d = new Date(c.lastMessageAt);
      if (d >= today) groups[1].items.push(c);
      else if (d >= yesterday) groups[2].items.push(c);
      else groups[3].items.push(c);
    }

    return groups.filter((g) => g.items.length > 0);
  }, [conversations]);

  const activeConversation = conversations.find((c) => c.id === activeId);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-card border-r border-border">
      <div className="p-3.5 space-y-2.5 border-b border-border">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-95 transition-all cursor-pointer shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            aria-label="Search conversations"
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-input bg-background text-xs text-foreground"
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`px-2 py-1 rounded-md cursor-pointer ${!showArchived ? "bg-secondary text-foreground font-semibold" : ""}`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`px-2 py-1 rounded-md cursor-pointer ${showArchived ? "bg-secondary text-foreground font-semibold" : ""}`}
          >
            Archived
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {groupedConversations.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6 px-2">
            {showArchived ? "No archived chats." : "No saved conversations yet."}
          </p>
        ) : (
          groupedConversations.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
              {group.items.map((conv) => {
                const isSelected = conv.id === activeId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                      isSelected
                        ? "bg-primary/15 text-foreground border border-primary/30"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    }`}
                  >
                    {editingTitleId === conv.id ? (
                      <input
                        type="text"
                        autoFocus
                        value={editingTitleVal}
                        onChange={(e) => setEditingTitleVal(e.target.value)}
                        onBlur={() => handleRenameConversation(conv.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameConversation(conv.id);
                          if (e.key === "Escape") setEditingTitleId(null);
                        }}
                        className="flex-1 bg-background border border-primary rounded px-2 py-1 text-xs text-foreground"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(conv.id)}
                        className="flex-1 text-left truncate font-medium cursor-pointer"
                      >
                        {conv.title}
                      </button>
                    )}

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(conv)}
                        aria-label="Pin conversation"
                        className="p-1 rounded hover:bg-secondary cursor-pointer"
                      >
                        <Pin className={`h-3 w-3 ${conv.isPinned ? "text-primary" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTitleId(conv.id);
                          setEditingTitleVal(conv.title);
                        }}
                        aria-label="Rename conversation"
                        className="p-1 rounded hover:bg-secondary cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(conv)}
                        aria-label="Archive conversation"
                        className="p-1 rounded hover:bg-secondary cursor-pointer"
                      >
                        <Archive className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(conv.id)}
                        aria-label="Delete conversation"
                        className="p-1 rounded hover:bg-destructive/15 text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="-m-5 sm:-m-8 lg:-m-10 flex h-[calc(100vh-4rem)] bg-background text-foreground overflow-hidden">
      {/* Desktop Conversation Sidebar */}
      {sidebarOpen && (
        <aside className="hidden lg:block w-72 shrink-0 h-full">{sidebarContent}</aside>
      )}

      {/* Mobile Conversation Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/70 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setMobileSidebarOpen(false)} />
          <div className="relative w-72 h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Conversational Panel */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Toolbar */}
        <div className="h-14 px-4 border-b border-border bg-card/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((s) => !s)}
              aria-label="Toggle desktop chat history"
              className="hidden lg:inline-flex p-2 rounded-lg border border-border hover:bg-secondary cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open chat history"
              className="lg:hidden inline-flex p-2 rounded-lg border border-border hover:bg-secondary cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-bold truncate">
              {activeConversation?.title || "SkillBridge AI Assistant"}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                geminiConfigured
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  : "bg-amber-500/10 text-amber-500 border-amber-500/20"
              }`}
            >
              {geminiConfigured ? "SKILLBRIDGE AI READY" : "AI UNCONFIGURED"}
            </span>
            {activeId && messages.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                aria-label="Clear conversation messages"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Unconfigured AI Notice */}
        {!geminiConfigured && (
          <div className="mx-4 mt-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-500 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>SkillBridge AI provider is not configured.</strong> Configure server AI credentials in Settings and restart the server to enable live streaming responses.{" "}
              <Link href="/dashboard/settings/integrations" className="underline font-semibold">
                Check Integrations →
              </Link>
            </div>
          </div>
        )}

        {errorBanner && (
          <div role="alert" className="mx-4 mt-3 p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-xs text-destructive flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner("")}
              aria-label="Dismiss error"
              className="p-1 hover:bg-destructive/10 rounded cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Messages or Welcome Screen */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-7 pb-8">
          <div className="max-w-3xl mx-auto space-y-5">
            {loadingConv ? (
              <div className="py-16 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading conversation...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-10 sm:py-16 space-y-8 animate-fade-up">
                <div className="text-center space-y-3">
                  <div className="mx-auto w-fit p-3 rounded-2xl bg-primary/10 border border-primary/20">
                    <SkillBridgeMark className="h-9 w-9 text-primary" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Hey, {userName}
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
                    Ask coding, SQL, AI/ML, interview, or resume questions—or attach documents and inspect your SkillBridge workspace data.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  {WELCOME_SUGGESTIONS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() => setInput(item.prompt)}
                        className="p-4 rounded-2xl bg-card border border-border hover:border-primary/40 text-left transition-all cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-primary">
                          <Icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {item.prompt}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {isUser ? (
                      <div className="max-w-[85%] space-y-1.5">
                        {editingMessageId === msg.id ? (
                          <div className="p-3 rounded-2xl bg-card border border-primary space-y-2">
                            <textarea
                              rows={3}
                              value={editingMessageText}
                              onChange={(e) => setEditingMessageText(e.target.value)}
                              className="w-full bg-background border border-input rounded-xl p-2.5 text-sm"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMessageId(null)}
                                className="px-3 py-1 rounded-lg border border-border text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = editingMessageText;
                                  setEditingMessageId(null);
                                  handleSendMessage(next, msg.id);
                                }}
                                className="px-3 py-1 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                              >
                                Save &amp; Resubmit
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="group relative rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-4 py-3 text-sm leading-relaxed shadow-sm">
                            {msg.attachmentsMeta && msg.attachmentsMeta.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {msg.attachmentsMeta.map((att, idx) => (
                                  <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded-md bg-black/20 text-[11px] font-mono"
                                  >
                                    📎 {att.name}
                                  </span>
                                ))}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                            <div className="mt-1.5 flex items-center justify-end gap-2 opacity-75 text-[10px]">
                              {!streaming && !msg.id.startsWith("temp-") && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMessageId(msg.id);
                                    setEditingMessageText(msg.content);
                                  }}
                                  aria-label="Edit message"
                                  className="hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Edit</span>
                                </button>
                              )}
                              <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full flex items-start gap-3">
                        <div className="p-1.5 rounded-xl bg-primary/10 border border-primary/20 shrink-0 mt-0.5">
                          <SkillBridgeMark className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          {streaming && msg.status === "STREAMING" && !msg.content && (
                            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border text-xs text-muted-foreground">
                              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                              <span className="h-2 w-2 rounded-full bg-primary animate-pulse [animation-delay:150ms]" />
                              <span className="h-2 w-2 rounded-full bg-primary animate-pulse [animation-delay:300ms]" />
                              <span className="ml-1">Thinking...</span>
                            </div>
                          )}

                          {!streaming && msg.status === "STREAMING" && !msg.content && (
                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
                              <span>Response was interrupted before arriving.</span>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg.id)}
                                className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-semibold cursor-pointer shrink-0"
                              >
                                Retry
                              </button>
                            </div>
                          )}

                          {msg.content && <MarkdownMessage content={msg.content} />}

                          {msg.status === "INTERRUPTED" && (
                            <p className="text-xs font-mono text-amber-500">
                              Generation stopped before completion.
                            </p>
                          )}

                          {msg.status === "FAILED" && (
                            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-xs text-destructive flex items-center justify-between gap-2">
                              <span>{msg.errorMessage || "Response failed."}</span>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg.id)}
                                className="px-2.5 py-1 rounded-lg bg-destructive text-white font-semibold cursor-pointer"
                              >
                                Retry
                              </button>
                            </div>
                          )}

                          {msg.status !== "STREAMING" && !msg.id.startsWith("temp-") && (
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-secondary hover:text-foreground cursor-pointer"
                              >
                                {copiedId === msg.id ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-secondary hover:text-foreground cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Regenerate</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg.id, "UP")}
                                aria-label="Thumbs up"
                                className={`p-1 rounded-lg hover:bg-secondary cursor-pointer ${
                                  msg.feedback?.rating === "UP" ? "text-primary" : ""
                                }`}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg.id, "DOWN")}
                                aria-label="Thumbs down"
                                className={`p-1 rounded-lg hover:bg-secondary cursor-pointer ${
                                  msg.feedback?.rating === "DOWN" ? "text-destructive" : ""
                                }`}
                              >
                                <ThumbsDown className="h-3.5 w-3.5" />
                              </button>
                              <span className="ml-auto text-[10px] font-medium text-muted-foreground">
                                SkillBridge AI
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {generatedVisuals.map((vis) => (
              <div
                key={vis.id}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm animate-fade-up"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-secondary/40 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="font-semibold truncate">{vis.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium shrink-0">
                      {vis.style}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {vis.svg && (
                      <button
                        type="button"
                        onClick={() => downloadSvgFile(vis.svg!, `${vis.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.svg`)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-[11px] font-medium cursor-pointer"
                      >
                        <Download className="h-3 w-3" /> SVG
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (vis.svg) {
                          downloadSvgAsPng(vis.svg, `${vis.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`).catch(() => null);
                        } else {
                          const a = document.createElement("a");
                          a.href = vis.dataUrl;
                          a.download = `${vis.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`;
                          a.click();
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold cursor-pointer"
                    >
                      <Download className="h-3 w-3" /> PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => setGeneratedVisuals((prev) => prev.filter((item) => item.id !== vis.id))}
                      aria-label="Close visual"
                      className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="p-4 flex justify-center bg-background/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={vis.dataUrl}
                    alt={vis.title}
                    className="max-w-full max-h-[420px] h-auto rounded-xl border border-border/60 shadow-xs"
                  />
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Anchored Composer */}
        <div className="border-t border-border bg-card/80 backdrop-blur-md px-4 py-3 shrink-0">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {(attachments.length > 0 || selectedToolAction) && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att, idx) => (
                  <span
                    key={`${att.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary border border-border text-xs"
                  >
                    <span>📎 {att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${att.name}`}
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {selectedToolAction && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-semibold">
                    <Wrench className="h-3 w-3" />
                    <span>Tool: {selectedToolAction.label}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedToolAction(null)}
                      aria-label="Remove tool action"
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            )}

            <div className="relative rounded-2xl border border-input bg-background p-3 shadow-sm focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/15 transition-all">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask SkillBridge AI anything... (Enter to send, Shift+Enter for newline)"
                aria-label="Message SkillBridge AI Assistant"
                maxLength={MAX_MESSAGE_CHARS}
                className="w-full resize-none border-0 bg-transparent px-2 py-1 text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none focus-visible:outline-none focus:ring-0 max-h-40"
              />

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                <div className="flex items-center gap-1.5 relative">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,.ts,.tsx,.js,.jsx,.py,.json,.sql,.css,.html,.yml,.yaml,.csv"
                    onChange={handleAttachFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile || streaming}
                    aria-label="Attach document or code file"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {uploadingFile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Paperclip className="h-3.5 w-3.5 text-primary" />
                    )}
                    <span className="hidden sm:inline">Attach</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!imagePrompt.trim() && input.trim()) {
                        setImagePrompt(input.trim());
                      }
                      setImageModalOpen(true);
                    }}
                    disabled={streaming || generatingImage}
                    aria-label="Generate visual diagram or image"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-primary" />
                    <span className="hidden sm:inline">Image / Diagram</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setToolMenuOpen((o) => !o)}
                    aria-label="Attach SkillBridge workspace tool"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-medium cursor-pointer"
                  >
                    <Wrench className="h-3.5 w-3.5 text-primary" />
                    <span className="hidden sm:inline">Workspace Tools</span>
                  </button>

                  {toolMenuOpen && (
                    <div className="absolute bottom-11 left-0 w-64 p-2 rounded-xl bg-card border border-border shadow-xl z-20 space-y-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedToolAction({
                            label: "List My Resumes",
                            payload: { tool: "list_user_resumes" },
                          });
                          setToolMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-secondary flex items-center gap-2 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-primary" />
                        <span>Include My Saved Resumes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedToolAction({
                            label: "List GitHub Scans",
                            payload: { tool: "list_github_scans" },
                          });
                          setToolMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-secondary flex items-center gap-2 cursor-pointer"
                      >
                        <GitBranch className="h-3.5 w-3.5 text-primary" />
                        <span>Include My GitHub Scans</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedToolAction({
                            label: "Latest ML Experiment",
                            payload: { tool: "get_latest_ml_experiment" },
                          });
                          setToolMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-secondary flex items-center gap-2 cursor-pointer"
                      >
                        <FlaskConical className="h-3.5 w-3.5 text-primary" />
                        <span>Include ML Experiment Metrics</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {input.length}/{MAX_MESSAGE_CHARS}
                  </span>
                  {streaming ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      aria-label="Stop generating"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-destructive text-white text-xs font-bold cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={!input.trim()}
                      aria-label="Send message"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-95 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Conversation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-card border border-border space-y-4 shadow-2xl">
            <h3 className="font-bold text-base">Delete conversation?</h3>
            <p className="text-xs text-muted-foreground">
              This permanently removes the conversation and its messages from the database.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteConversation(confirmDeleteId)}
                className="px-4 py-2 rounded-xl bg-destructive text-white text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Image & Diagram Generator Modal */}
      {imageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleGenerateVisual}
            className="max-w-lg w-full p-6 rounded-2xl bg-card border border-border space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-primary" />
                <h3 className="font-bold text-base">Generate Visual Diagram or Image</h3>
              </div>
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Creates a crisp architecture infographic, system flow illustration, or high-resolution visual you can download as PNG or SVG.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Visual Style</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["architecture", "diagram", "infographic", "illustration"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setImageStyle(st)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium capitalize cursor-pointer transition-colors ${
                      imageStyle === st
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:bg-secondary"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Prompt Description</label>
              <textarea
                rows={3}
                required
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="e.g. Microservices e-commerce architecture with API gateway, Auth service, Redis cache, and MySQL database"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generatingImage || imagePrompt.trim().length < 3}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {generatingImage ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{generatingImage ? "Generating..." : "Generate Visual"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clear Conversation Modal */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-card border border-border space-y-4 shadow-2xl">
            <h3 className="font-bold text-base">Clear all messages?</h3>
            <p className="text-xs text-muted-foreground">
              This removes all messages in this conversation while keeping the thread entry.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearConversation}
                className="px-4 py-2 rounded-xl bg-destructive text-white text-xs font-semibold cursor-pointer"
              >
                Clear Messages
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
