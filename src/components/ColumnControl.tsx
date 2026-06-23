"use client";

import { ChevronDown } from "lucide-react";
import clsx from "clsx";
import type { ChartSpec, DataColumn, ParsedDataset } from "@/lib/types";
import { CHART_TYPE_OPTIONS, COUNT_VALUE } from "@/lib/chart-engine";

interface ColumnControlProps {
  dataset: ParsedDataset;
  spec: ChartSpec;
  onChange: (spec: ChartSpec) => void;
  onGenerate: () => void;
  loading?: boolean;
  compact?: boolean;
  variant?: "default" | "strip";
}

function StripSelect({
  label,
  value,
  columns,
  onChange,
  extraOptions,
}: {
  label: string;
  value: string;
  columns: DataColumn[];
  onChange: (value: string) => void;
  extraOptions?: { value: string; label: string }[];
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-xs font-medium text-ink-muted">{label}</span>
      <div className="relative min-w-[120px] max-w-[180px]">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none truncate rounded-lg border border-border bg-surface py-1.5 pl-2.5 pr-7 text-xs text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        >
          {extraOptions?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          {columns.map((col) => (
            <option key={col.name} value={col.name}>
              {col.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={12}
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-faint"
        />
      </div>
    </div>
  );
}

function ColumnSelect({
  label,
  hint,
  value,
  columns,
  onChange,
  allowEmpty,
  emptyLabel,
}: {
  label: string;
  hint?: string;
  value: string;
  columns: DataColumn[];
  onChange: (value: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-ink-muted">
        {label}
        {hint && (
          <span className="ml-1 font-normal text-ink-faint">· {hint}</span>
        )}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none rounded-lg border border-border bg-surface px-3 py-2 pr-8 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        >
          {allowEmpty && (
            <option value="">{emptyLabel ?? "Auto"}</option>
          )}
          {columns.map((col) => (
            <option key={col.name} value={col.name}>
              {col.name} ({col.type})
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint"
        />
      </div>
    </div>
  );
}

export function ColumnControl({
  dataset,
  spec,
  onChange,
  onGenerate,
  loading,
  compact = false,
  variant = "default",
}: ColumnControlProps) {
  const { columns } = dataset;
  const categoryColumns = columns.filter(
    (c) => c.type === "string" || c.type === "date" || c.type === "boolean"
  );
  const numericColumns = columns.filter((c) => c.type === "number");
  const isHistogram = spec.type === "histogram";
  const isScatter = spec.type === "scatter";
  const usesCount = spec.y === COUNT_VALUE;

  const xLabel = isHistogram
    ? "Value"
    : isScatter
      ? "X"
      : "X";

  const yLabel = isScatter ? "Y" : "Y";

  const xCandidates = isHistogram || isScatter ? numericColumns : categoryColumns;
  const yCandidates = isScatter ? numericColumns : numericColumns;

  const patch = (partial: Partial<ChartSpec>) => {
    const next = { ...spec, ...partial };

    if (partial.type) {
      if (partial.type === "histogram" || partial.type === "scatter") {
        const num = numericColumns.find((c) => c.name === next.x) ?? numericColumns[0];
        if (num) next.x = num.name;
        if (partial.type === "scatter") {
          const yNum =
            numericColumns.find((c) => c.name !== next.x && c.name !== COUNT_VALUE) ??
            numericColumns.find((c) => c.name !== next.x);
          if (yNum) next.y = yNum.name;
          else if (next.y === COUNT_VALUE || !next.y) next.y = numericColumns[0]?.name;
        }
      } else {
        if (!categoryColumns.find((c) => c.name === next.x)) {
          next.x = categoryColumns[0]?.name ?? next.x;
        }
        if (next.y !== COUNT_VALUE && !numericColumns.find((c) => c.name === next.y)) {
          next.y = COUNT_VALUE;
        }
      }
    }

    onChange(next);
  };

  if (variant === "strip") {
    return (
      <div className="card flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5">
        <span className="shrink-0 text-xs font-semibold text-ink-faint">Chart</span>
        <div className="hidden h-5 w-[0.5625px] bg-border sm:block" />

        <div className="flex flex-wrap items-center gap-1">
          {CHART_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => patch({ type: opt.value })}
              className={clsx(
                "btn-hover-border rounded-full px-2.5 py-0.5 text-xs font-medium",
                spec.type === opt.value
                  ? "btn-hover-border-filled bg-button text-button-text"
                  : "bg-surface text-ink-muted hover:text-ink"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="hidden h-5 w-[0.5625px] bg-border md:block" />

        <StripSelect
          label={xLabel}
          value={spec.x ?? ""}
          columns={xCandidates.length > 0 ? xCandidates : columns}
          onChange={(x) => patch({ x })}
        />

        {!isHistogram && (
          <StripSelect
            label={yLabel}
            value={spec.y ?? COUNT_VALUE}
            columns={yCandidates}
            onChange={(y) => patch({ y })}
            extraOptions={
              !isScatter
                ? [{ value: COUNT_VALUE, label: "Row count" }]
                : undefined
            }
          />
        )}

        <button
          type="button"
          onClick={onGenerate}
          disabled={loading || !spec.x}
          className="btn-hover-border btn-hover-border-filled ml-auto shrink-0 rounded-lg bg-button px-4 py-1.5 text-xs font-medium text-button-text hover:bg-button-hover disabled:opacity-40"
        >
          {loading ? "Generating…" : "Generate"}
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Chart settings</h2>
        {!compact && (
          <span className="text-xs text-ink-faint">Manual column control</span>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-ink-muted">
          Chart type
        </label>
        <div className="flex flex-wrap gap-1.5">
          {CHART_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => patch({ type: opt.value })}
              className={`btn-hover-border rounded-full px-3 py-1 text-xs font-medium ${
                spec.type === opt.value
                  ? "btn-hover-border-filled bg-button text-button-text"
                  : "bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ColumnSelect
          label={isHistogram ? "Value column" : isScatter ? "X axis" : "Category / X axis"}
          hint={isHistogram ? "distribution" : "group by"}
          value={spec.x ?? ""}
          columns={xCandidates.length > 0 ? xCandidates : columns}
          onChange={(x) => patch({ x })}
        />

        {!isHistogram && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              {isScatter ? "Y axis" : "Value / Y axis"}
              {usesCount && (
                <span className="ml-1 font-normal text-ink-faint">· counting rows</span>
              )}
            </label>
            <div className="relative">
              <select
                value={spec.y ?? COUNT_VALUE}
                onChange={(e) => patch({ y: e.target.value })}
                className="w-full appearance-none rounded-lg border border-border bg-surface px-3 py-2 pr-8 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {!isScatter && (
                  <option value={COUNT_VALUE}>Row count</option>
                )}
                {yCandidates.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name} ({col.type})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint"
              />
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onGenerate}
        disabled={loading || !spec.x}
        className="btn-hover-border btn-hover-border-filled w-full rounded-xl bg-button py-2.5 text-sm font-medium text-button-text hover:bg-button-hover disabled:opacity-40"
      >
        {loading ? "Generating…" : "Generate chart"}
      </button>
    </div>
  );
}
