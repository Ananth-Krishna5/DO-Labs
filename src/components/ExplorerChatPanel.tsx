"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Send, Loader2 } from "lucide-react";
import clsx from "clsx";
import type { ChartResult, ChartSpec, ParsedDataset } from "@/lib/types";
import { COUNT_VALUE, EXAMPLE_QUERIES } from "@/lib/chart-engine";
import { fetchChartInsights } from "@/lib/chart-insights";
import {
  type ChatMessage,
  createMessageId,
} from "@/lib/chat-types";

interface ExplorerChatPanelProps {
  dataset: ParsedDataset;
  chart: ChartResult | null;
  loading: boolean;
  onSendMessage: (query: string) => void;
}

function formatSpecSummary(spec: ChartSpec): string {
  const yAxis =
    spec.y === COUNT_VALUE || !spec.y ? "row count" : spec.y;
  return `${spec.type.charAt(0).toUpperCase() + spec.type.slice(1)} chart · ${spec.x} × ${yAxis}`;
}

function InsightsBubble({
  insights,
}: {
  insights: NonNullable<ChatMessage["insights"]>;
}) {
  return (
    <div className="space-y-2">
      <p className="font-display text-sm font-medium leading-snug text-ink">
        {insights.headline}
      </p>
      <p className="text-xs leading-relaxed text-ink-muted">
        {insights.summary}
      </p>
      <ul className="space-y-1">
        {insights.bullets.map((bullet) => (
          <li
            key={bullet}
            className="flex items-start gap-2 text-xs text-ink"
          >
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span className="leading-relaxed">{bullet}</span>
          </li>
        ))}
      </ul>
      {insights.notable && (
        <div className="rounded-lg border border-accent/20 bg-accent-soft/40 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-accent-hover">
            Notable
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink">
            {insights.notable}
          </p>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={clsx("flex", isUser ? "justify-end" : "justify-start")}
    >
      <div
        className={clsx(
          "max-w-[92%] rounded-2xl px-3.5 py-2.5",
          isUser
            ? "rounded-br-md bg-button text-button-text"
            : "rounded-bl-md bg-surface text-ink"
        )}
      >
        {!isUser && message.kind === "insights" && message.insights ? (
          <InsightsBubble insights={message.insights} />
        ) : message.kind === "loading" ? (
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 size={14} className="animate-spin" />
            {message.content}
          </div>
        ) : (
          <p
            className={clsx(
              "leading-relaxed",
              isUser ? "text-sm text-button-text" : "text-xs text-ink"
            )}
          >
            {message.content}
          </p>
        )}
        {message.kind === "chart-spec" && message.spec && (
          <p className="mt-1.5 text-[10px] text-ink-faint">
            {formatSpecSummary(message.spec)}
          </p>
        )}
      </div>
    </motion.div>
  );
}

export function ExplorerChatPanel({
  dataset,
  chart,
  loading,
  onSendMessage,
}: ExplorerChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastChartKeyRef = useRef<string | null>(null);
  const pendingUserRef = useRef(false);

  useEffect(() => {
    setMessages([
      {
        id: createMessageId(),
        role: "assistant",
        kind: "text",
        content: `Ready to explore ${dataset.fileName} — ${dataset.rowCount.toLocaleString()} rows, ${dataset.columns.length} columns. Ask me to build a chart or refine what you see.`,
        timestamp: Date.now(),
      },
    ]);
    lastChartKeyRef.current = null;
    pendingUserRef.current = false;
  }, [dataset.fileName, dataset.rowCount, dataset.columns.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const appendInsights = useCallback(
    async (currentChart: ChartResult) => {
      const loadingId = createMessageId();
      setMessages((prev) => [
        ...prev,
        {
          id: loadingId,
          role: "assistant",
          kind: "loading",
          content: "Analyzing chart…",
          timestamp: Date.now(),
        },
      ]);

      try {
        const insights = await fetchChartInsights(currentChart, dataset);
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== loadingId)
            .concat({
              id: createMessageId(),
              role: "assistant",
              kind: "insights",
              content: insights.headline,
              insights,
              timestamp: Date.now(),
            })
        );
      } catch {
        setMessages((prev) =>
          prev
            .filter((m) => m.id !== loadingId)
            .concat({
              id: createMessageId(),
              role: "assistant",
              kind: "error",
              content: "Couldn't generate insights right now.",
              timestamp: Date.now(),
            })
        );
      }
    },
    [dataset]
  );

  useEffect(() => {
    if (!chart || loading) return;

    const chartKey = JSON.stringify(chart.spec);
    if (lastChartKeyRef.current === chartKey) return;
    lastChartKeyRef.current = chartKey;

    const fromChat = pendingUserRef.current;
    pendingUserRef.current = false;

    setMessages((prev) => {
      const next = [...prev];
      if (fromChat) {
        next.push({
          id: createMessageId(),
          role: "assistant",
          kind: "chart-spec",
          content: "Chart updated.",
          spec: chart.spec,
          timestamp: Date.now(),
        });
      } else {
        next.push({
          id: createMessageId(),
          role: "assistant",
          kind: "chart-spec",
          content: "Generated from chart settings.",
          spec: chart.spec,
          timestamp: Date.now(),
        });
      }
      return next;
    });

    void appendInsights(chart);
  }, [chart, loading, appendInsights]);

  const submitMessage = useCallback(() => {
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [
      ...prev,
      {
        id: createMessageId(),
        role: "user",
        kind: "text",
        content: text,
        timestamp: Date.now(),
      },
    ]);
    setInput("");
    pendingUserRef.current = true;
    onSendMessage(text);
  }, [input, loading, onSendMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleSuggestion = (example: string) => {
    if (loading) return;
    setMessages((prev) => [
      ...prev,
      {
        id: createMessageId(),
        role: "user",
        kind: "text",
        content: example,
        timestamp: Date.now(),
      },
    ]);
    pendingUserRef.current = true;
    onSendMessage(example);
  };

  return (
    <div className="card flex h-full min-h-0 flex-col overflow-hidden rounded-xl">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Sparkles size={14} />
          </div>
          <div>
            <h3 className="font-display text-sm font-medium text-ink">
              Data assistant
            </h3>
            <p className="text-[10px] text-ink-faint">
              Aggregates only — file stays local
            </p>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </AnimatePresence>
      </div>

      {messages.length <= 1 && (
        <div className="shrink-0 space-y-1.5 px-3 pb-2">
          {EXAMPLE_QUERIES.slice(0, 3).map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => handleSuggestion(example)}
              disabled={loading}
              className="btn-hover-border block w-full rounded-lg bg-surface px-2.5 py-1.5 text-left text-[11px] text-ink-muted hover:text-ink disabled:opacity-50"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t border-border p-3"
      >
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitMessage();
              }
            }}
            placeholder="Describe your chart…"
            disabled={loading}
            rows={2}
            className="w-full resize-none rounded-xl border border-border bg-surface py-2.5 pl-3 pr-11 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn-hover-border btn-hover-border-filled absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-button text-button-text hover:bg-button-hover disabled:opacity-40"
            aria-label="Send message"
          >
            <Send size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}

export function ChatPanelPlaceholder() {
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 px-6 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface-raised text-ink-faint">
        <Sparkles size={18} />
      </div>
      <p className="font-display text-base font-medium text-ink-muted">
        Assistant unlocks after upload
      </p>
      <p className="mt-1 max-w-[200px] text-xs leading-relaxed text-ink-faint">
        Upload a file on the left to start chatting about your data
      </p>
    </div>
  );
}
