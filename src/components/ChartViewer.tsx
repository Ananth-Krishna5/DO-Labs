"use client";

import dynamic from "next/dynamic";
import type { ChartResult } from "@/lib/types";

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

interface ChartViewerProps {
  chart: ChartResult | null;
  loading?: boolean;
  height?: number;
  fill?: boolean;
}

export function ChartViewer({
  chart,
  loading,
  height = 400,
  fill = false,
}: ChartViewerProps) {
  const shellStyle = fill ? undefined : { minHeight: height };

  if (loading) {
    return (
      <div
        style={shellStyle}
        className={`card flex items-center justify-center rounded-xl ${fill ? "h-full min-h-0" : ""}`}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
          <p className="text-sm text-ink-muted">Generating chart…</p>
        </div>
      </div>
    );
  }

  if (!chart) {
    return (
      <div
        style={shellStyle}
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-raised px-6 text-center ${fill ? "h-full min-h-0" : ""}`}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-raised text-ink-faint">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="12" width="4" height="9" rx="1" />
            <rect x="10" y="7" width="4" height="14" rx="1" />
            <rect x="17" y="3" width="4" height="18" rx="1" />
          </svg>
        </div>
        <p className="font-display text-lg font-medium text-ink-muted">
          Your chart will appear here
        </p>
        <p className="mt-1 max-w-xs text-sm text-ink-faint">
          Upload a file and describe what you want to visualize
        </p>
      </div>
    );
  }

  return (
    <div
      className={`card overflow-hidden rounded-xl p-2 ${fill ? "h-full" : ""}`}
    >
      <Plot
        data={chart.plotlyData}
        layout={{
          ...chart.plotlyLayout,
          autosize: true,
          height,
        }}
        config={{
          displayModeBar: true,
          displaylogo: false,
          modeBarButtonsToRemove: ["lasso2d", "select2d"],
          toImageButtonOptions: {
            format: "png",
            filename: "dataobserve-chart",
            height: 800,
            width: 1200,
          },
        }}
        style={{ width: "100%", height: `${height}px` }}
        useResizeHandler
      />
    </div>
  );
}
