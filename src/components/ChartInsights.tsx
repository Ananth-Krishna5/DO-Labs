"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, RefreshCw, AlertCircle } from "lucide-react";
import clsx from "clsx";
import type { ChartResult, ParsedDataset } from "@/lib/types";
import {
  extractChartSummary,
  type ChartInsightsResult,
} from "@/lib/chart-insights";

interface ChartInsightsProps {
  chart: ChartResult;
  dataset: ParsedDataset;
  variant?: "default" | "panel";
}

export function ChartInsights({
  chart,
  dataset,
  variant = "default",
}: ChartInsightsProps) {
  const [insights, setInsights] = useState<ChartInsightsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPanel = variant === "panel";

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const summary = extractChartSummary(chart, dataset);
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(summary),
      });

      if (!res.ok) throw new Error("Could not generate insights");

      const data = (await res.json()) as ChartInsightsResult;
      setInsights(data);
    } catch {
      setError("Insights unavailable right now. Try again.");
    } finally {
      setLoading(false);
    }
  }, [chart, dataset]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  return (
    <div
      className={clsx(
        "card relative overflow-hidden rounded-xl",
        isPanel && "flex h-full min-h-[280px] flex-col"
      )}
    >
      <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-accent via-accent/60 to-accent/20" />

      <div
        className={clsx(
          "flex flex-col pl-5",
          isPanel ? "h-full p-4 pl-6" : "p-5 pl-6"
        )}
      >
        <div
          className={clsx(
            "flex shrink-0 items-center justify-between gap-3",
            isPanel ? "mb-3" : "mb-4"
          )}
        >
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Sparkles size={14} />
            </div>
            <div>
              <h3
                className={clsx(
                  "font-display font-medium text-ink",
                  isPanel ? "text-sm" : "text-base"
                )}
              >
                Chart insights
              </h3>
              {!isPanel && (
                <p className="text-[11px] text-ink-faint">
                  Aggregated stats only — your file stays local
                </p>
              )}
            </div>
          </div>

          <button
            onClick={fetchInsights}
            disabled={loading}
            className={clsx(
              "btn-hover-border inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink disabled:opacity-50"
            )}
            aria-label="Regenerate insights"
          >
            <RefreshCw size={12} className={clsx(loading && "animate-spin")} />
            {!isPanel && "Refresh"}
          </button>
        </div>

        <div
          className={clsx(
            isPanel && "min-h-0 flex-1 overflow-y-auto pr-1"
          )}
        >
          {loading && !insights && (
            <div className="space-y-3" aria-live="polite" aria-busy="true">
              <div className="h-4 w-3/4 animate-pulse rounded bg-surface-sunken" />
              <div className="h-3 w-full animate-pulse rounded bg-surface-sunken" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-surface-sunken" />
              <div className="mt-3 space-y-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-2.5 animate-pulse rounded bg-surface-sunken"
                    style={{ width: `${85 - i * 10}%` }}
                  />
                ))}
              </div>
            </div>
          )}

          {error && !insights && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            {insights && (
              <motion.div
                key={insights.headline}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                <p
                  className={clsx(
                    "font-display font-medium leading-snug tracking-tight text-ink",
                    isPanel ? "text-base" : "text-lg"
                  )}
                >
                  {insights.headline}
                </p>

                <p
                  className={clsx(
                    "mt-2 leading-relaxed text-ink-muted",
                    isPanel ? "text-xs" : "text-sm"
                  )}
                >
                  {insights.summary}
                </p>

                <ul className={clsx("space-y-1.5", isPanel ? "mt-3" : "mt-4")}>
                  {insights.bullets.map((bullet, i) => (
                    <motion.li
                      key={bullet}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 * (i + 1), duration: 0.3 }}
                      className={clsx(
                        "flex items-start gap-2 text-ink",
                        isPanel ? "text-xs" : "text-sm"
                      )}
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                      <span className="leading-relaxed">{bullet}</span>
                    </motion.li>
                  ))}
                </ul>

                {insights.notable && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35, duration: 0.3 }}
                    className={clsx(
                      "rounded-lg border border-accent/20 bg-accent-soft/50",
                      isPanel ? "mt-3 px-3 py-2" : "mt-4 px-3.5 py-2.5"
                    )}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-accent-hover">
                      Notable
                    </p>
                    <p
                      className={clsx(
                        "mt-0.5 leading-relaxed text-ink",
                        isPanel ? "text-xs" : "text-sm"
                      )}
                    >
                      {insights.notable}
                    </p>
                  </motion.div>
                )}

                {!isPanel && (
                  <p className="mt-4 text-[10px] text-ink-faint">
                    {insights.source === "llm"
                      ? "Generated by AI from chart aggregates"
                      : "Generated from chart statistics"}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export function InsightsPlaceholder() {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-sunken/60 px-6 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Sparkles size={18} />
      </div>
      <p className="font-display text-base font-medium text-ink-muted">
        Insights appear here
      </p>
      <p className="mt-1 max-w-[200px] text-xs leading-relaxed text-ink-faint">
        Generate a chart and AI commentary will sit alongside your visualization
      </p>
    </div>
  );
}
