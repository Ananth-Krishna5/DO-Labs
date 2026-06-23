"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { DataColumn, ParsedDataset } from "@/lib/types";

const ROW_HEIGHT = 33;
const OVERSCAN = 6;

interface DataPreviewProps {
  dataset: ParsedDataset | null;
  maxRows?: number;
  compact?: boolean;
  fill?: boolean;
}

function CellValue({
  value,
  compact,
}: {
  value: string;
  compact: boolean;
}) {
  return (
    <td
      title={value}
      className={clsx(
        "max-w-[180px] truncate whitespace-nowrap text-ink",
        compact ? "px-2.5 py-1.5" : "px-3 py-2"
      )}
    >
      {value}
    </td>
  );
}

function VirtualRows({
  rows,
  columns,
  compact,
  scrollTop,
  viewportHeight,
}: {
  rows: Record<string, unknown>[];
  columns: DataColumn[];
  compact: boolean;
  scrollTop: number;
  viewportHeight: number;
}) {
  const totalRows = rows.length;
  const startIndex = Math.max(
    0,
    Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN
  );
  const visibleCount =
    Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(totalRows, startIndex + visibleCount);
  const topPad = startIndex * ROW_HEIGHT;
  const bottomPad = Math.max(0, (totalRows - endIndex) * ROW_HEIGHT);

  return (
    <>
      {topPad > 0 && (
        <tr aria-hidden="true">
          <td
            colSpan={columns.length}
            style={{ height: topPad, padding: 0, border: "none" }}
          />
        </tr>
      )}
      {rows.slice(startIndex, endIndex).map((row, i) => {
        const rowIndex = startIndex + i;
        return (
          <tr
            key={rowIndex}
            style={{ height: ROW_HEIGHT }}
            className="border-b border-border transition-colors last:border-0 hover:bg-accent-soft/30"
          >
            {columns.map((col) => (
              <CellValue
                key={col.name}
                value={String(row[col.name] ?? "—")}
                compact={compact}
              />
            ))}
          </tr>
        );
      })}
      {bottomPad > 0 && (
        <tr aria-hidden="true">
          <td
            colSpan={columns.length}
            style={{ height: bottomPad, padding: 0, border: "none" }}
          />
        </tr>
      )}
    </>
  );
}

export function DataPreview({
  dataset,
  maxRows = 8,
  compact = false,
  fill = false,
}: DataPreviewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(200);

  const updateViewport = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setViewportHeight(el.clientHeight);
    setScrollTop(el.scrollTop);
  }, []);

  useEffect(() => {
    updateViewport();
    const el = scrollRef.current;
    if (!el) return;

    const observer = new ResizeObserver(updateViewport);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateViewport, fill]);

  if (!dataset) return null;

  const columns = dataset.columns;
  const totalRows = dataset.rowCount;
  const allRows = dataset.rows;
  const staticRows = fill ? allRows : allRows.slice(0, maxRows);

  const rowLabel = fill
    ? `${totalRows.toLocaleString()} rows`
    : `Showing ${Math.min(staticRows.length, totalRows)} of ${totalRows.toLocaleString()}`;

  return (
    <div
      className={clsx(
        "card overflow-hidden rounded-xl",
        fill && "flex h-full min-h-0 flex-col"
      )}
    >
      <div
        className={clsx(
          "flex shrink-0 items-center justify-between border-b border-border",
          compact ? "px-3 py-2" : "px-4 py-2.5"
        )}
      >
        <span className="text-xs font-medium uppercase tracking-wider text-ink-faint">
          Data preview
        </span>
        <span className="text-xs text-ink-muted">
          {rowLabel} · {columns.length} columns
          {fill && columns.length > 6 && (
            <span className="ml-1.5 text-ink-faint">· scroll →</span>
          )}
        </span>
      </div>
      <div
        ref={scrollRef}
        onScroll={fill ? updateViewport : undefined}
        className={clsx(
          "overflow-x-auto",
          fill
            ? "min-h-0 flex-1 overflow-y-auto"
            : compact && "max-h-[140px] overflow-y-auto"
        )}
      >
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 shadow-[0_0.5625px_0_0_var(--color-border)]">
            <tr className="border-b border-border bg-surface">
              {columns.map((col) => (
                <th
                  key={col.name}
                  title={col.name}
                  className={clsx(
                    "whitespace-nowrap font-medium text-ink-muted",
                    compact ? "px-2.5 py-1.5" : "px-3 py-2"
                  )}
                >
                  {col.name}
                  <span className="ml-1 font-normal text-ink-faint">
                    {col.type}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fill ? (
              <VirtualRows
                rows={allRows}
                columns={columns}
                compact={compact}
                scrollTop={scrollTop}
                viewportHeight={viewportHeight}
              />
            ) : (
              staticRows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-border transition-colors last:border-0 hover:bg-accent-soft/30"
                >
                  {columns.map((col) => (
                    <CellValue
                      key={col.name}
                      value={String(row[col.name] ?? "—")}
                      compact={compact}
                    />
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
