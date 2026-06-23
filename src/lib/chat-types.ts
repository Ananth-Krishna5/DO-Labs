import type { ChartSpec } from "@/lib/types";
import type { ChartInsightsResult } from "@/lib/chart-insights";

export type ChatMessageKind =
  | "text"
  | "chart-spec"
  | "insights"
  | "loading"
  | "error";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  kind: ChatMessageKind;
  content: string;
  spec?: ChartSpec;
  insights?: ChartInsightsResult;
  timestamp: number;
}

export function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
