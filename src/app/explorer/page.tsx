"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Shield, ChevronDown, AlertCircle } from "lucide-react";
import { FileUpload } from "@/components/FileUpload";
import { ColumnControl } from "@/components/ColumnControl";
import { ChartViewer } from "@/components/ChartViewer";
import {
  ExplorerChatPanel,
  ChatPanelPlaceholder,
} from "@/components/ExplorerChatPanel";
import { DataPreview } from "@/components/DataPreview";
import {
  TOOLS,
  getToolById,
  detectFormat,
  type ToolId,
  type ParsedDataset,
  type ChartResult,
  type ChartSpec,
} from "@/lib/types";
import {
  parseFile,
  exportToCSV,
  downloadFile,
  sqliteToCSV,
} from "@/lib/parsers";
import {
  parseNaturalLanguageQuery,
  generateChart,
  suggestDefaultSpec,
} from "@/lib/chart-engine";
import clsx from "clsx";

const CHART_HEIGHT = 270;

const chatPanelMotion = {
  initial: { opacity: 0, x: 28, scale: 0.97 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: 28, scale: 0.97 },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
};

function ExplorerContent() {
  const searchParams = useSearchParams();
  const toolParam = searchParams.get("tool") as ToolId | null;

  const [activeToolId, setActiveToolId] = useState<ToolId>(
    toolParam && getToolById(toolParam) ? toolParam : "csv-to-chart"
  );
  const [file, setFile] = useState<File | null>(null);
  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [sqliteTables, setSqliteTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [sqliteDb, setSqliteDb] = useState<
    import("@/lib/parsers").SqliteDatabase | null
  >(null);
  const [chart, setChart] = useState<ChartResult | null>(null);
  const [chartSpec, setChartSpec] = useState<ChartSpec | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTool = getToolById(activeToolId)!;
  const isConversionTool = activeTool.outputType === "csv";
  const showChat = Boolean(dataset && !isConversionTool);

  useEffect(() => {
    if (toolParam && getToolById(toolParam)) {
      setActiveToolId(toolParam);
    }
  }, [toolParam]);

  const runGenerate = useCallback((spec: ChartSpec, data: ParsedDataset) => {
    setLoading(true);
    setError(null);

    setTimeout(() => {
      try {
        const result = generateChart(spec, data);
        setChart(result);
        setChartSpec(spec);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to generate chart"
        );
      } finally {
        setLoading(false);
      }
    }, 200);
  }, []);

  const applyDataset = useCallback((parsed: ParsedDataset) => {
    setDataset(parsed);
    setChartSpec(suggestDefaultSpec(parsed));
    setChart(null);
  }, []);

  const handleFileSelect = useCallback(
    async (selectedFile: File) => {
      setError(null);
      setChart(null);
      setFile(selectedFile);

      const format = detectFormat(selectedFile.name);
      if (!format) {
        setError("Unsupported file format.");
        return;
      }

      if (!activeTool.inputFormats.includes(format)) {
        setError(
          `This tool accepts ${activeTool.inputFormats.join(", ").toUpperCase()} files only.`
        );
        return;
      }

      setLoading(true);
      try {
        const parsed = await parseFile(selectedFile, format);
        applyDataset(parsed);

        if (format === "sqlite" && "tables" in parsed) {
          const sqliteParsed =
            parsed as import("@/lib/parsers").SqliteParseResult;
          setSqliteTables(sqliteParsed.tables);
          setSelectedTable(sqliteParsed.tables[0] ?? "");
          setSqliteDb(sqliteParsed.db);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to parse file");
        setDataset(null);
        setChartSpec(null);
      } finally {
        setLoading(false);
      }
    },
    [activeTool, applyDataset]
  );

  const handleTableChange = useCallback(
    async (tableName: string) => {
      if (!file || !sqliteDb) return;
      setSelectedTable(tableName);
      setLoading(true);
      setError(null);
      try {
        const parsed = await parseFile(file, "sqlite", tableName);
        applyDataset(parsed);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load table");
      } finally {
        setLoading(false);
      }
    },
    [file, sqliteDb, applyDataset]
  );

  const handleChatMessage = useCallback(
    (query: string) => {
      if (!dataset) return;
      const spec = parseNaturalLanguageQuery(query, dataset);
      setChartSpec(spec);
      runGenerate(spec, dataset);
    },
    [dataset, runGenerate]
  );

  const handleManualGenerate = useCallback(() => {
    if (!dataset || !chartSpec) return;
    runGenerate(chartSpec, dataset);
  }, [dataset, chartSpec, runGenerate]);

  const handleExportCSV = useCallback(async () => {
    if (!dataset) return;

    if (activeToolId === "sqlite-to-csv" && sqliteDb && selectedTable) {
      const csv = await sqliteToCSV(sqliteDb, selectedTable);
      downloadFile(csv, `${selectedTable}.csv`, "text/csv");
    } else {
      const csv = exportToCSV(dataset);
      const baseName = file?.name.replace(/\.[^.]+$/, "") ?? "export";
      downloadFile(csv, `${baseName}.csv`, "text/csv");
    }
  }, [dataset, activeToolId, sqliteDb, selectedTable, file]);

  const handleClear = () => {
    setFile(null);
    setDataset(null);
    setChart(null);
    setChartSpec(null);
    setError(null);
    setSqliteTables([]);
    setSelectedTable("");
    setSqliteDb(null);
  };

  const handleToolChange = (toolId: ToolId) => {
    setActiveToolId(toolId);
    handleClear();
  };

  return (
    <div className="explorer-shell mx-auto flex max-w-[96rem] flex-col px-4 sm:px-6">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-medium tracking-tight text-ink sm:text-2xl">
            Data Explorer
          </h1>
          <p className="hidden text-xs text-ink-muted sm:block">
            Upload, visualize, and explore with the assistant.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              onClick={() => handleToolChange(tool.id)}
              className={clsx(
                "btn-hover-border rounded-full px-3 py-1 text-xs font-medium",
                activeToolId === tool.id
                  ? "btn-hover-border-filled bg-button text-button-text"
                  : "bg-surface-raised text-ink-muted hover:text-ink"
              )}
            >
              {tool.title}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-3 xl:flex-row xl:items-stretch xl:overflow-hidden">
        {/* Left — Upload */}
        <aside className="w-full shrink-0 xl:w-56 xl:overflow-y-auto">
          <div className="space-y-2">
            <div className="card rounded-xl p-3">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-faint">
                Upload
              </h2>

              <FileUpload
                acceptedFormats={activeTool.inputFormats}
                onFileSelect={handleFileSelect}
                currentFile={file}
                onClear={handleClear}
              />

              {sqliteTables.length > 1 && (
                <div className="mt-2">
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    Table
                  </label>
                  <div className="relative">
                    <select
                      value={selectedTable}
                      onChange={(e) => handleTableChange(e.target.value)}
                      className="w-full appearance-none rounded-lg border border-border bg-surface px-3 py-1.5 pr-8 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      {sqliteTables.map((t) => (
                        <option key={t} value={t}>
                          {t}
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

              {error && (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}
            </div>

            {isConversionTool && dataset && (
              <div className="card rounded-xl p-3">
                <p className="mb-2 text-sm text-ink-muted">
                  {dataset.rowCount.toLocaleString()} rows ready to export.
                </p>
                <button
                  onClick={handleExportCSV}
                  className="btn-hover-border btn-hover-border-filled inline-flex w-full items-center justify-center gap-2 rounded-lg bg-button px-4 py-2 text-sm font-medium text-button-text transition-colors hover:bg-button-hover"
                >
                  <Download size={16} />
                  Download CSV
                </button>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-lg bg-surface-sunken/40 px-3 py-2">
              <Shield size={12} className="mt-0.5 shrink-0 text-success" />
              <p className="text-[10px] leading-relaxed text-ink-muted">
                Processed locally. Only aggregates leave your browser.
              </p>
            </div>
          </div>
        </aside>

        {/* Center — Chart strip + Chart + Data preview */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden">
          {!isConversionTool ? (
            <>
              {dataset && chartSpec && (
                <div className="shrink-0">
                  <ColumnControl
                    dataset={dataset}
                    spec={chartSpec}
                    onChange={setChartSpec}
                    onGenerate={handleManualGenerate}
                    loading={loading}
                    variant="strip"
                  />
                </div>
              )}

              <div className="shrink-0">
                <ChartViewer
                  chart={chart}
                  loading={loading && !chart}
                  height={CHART_HEIGHT}
                />
              </div>

              <div className="min-h-0 flex-1 overflow-hidden pb-2">
                {dataset ? (
                  <DataPreview dataset={dataset} compact fill />
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 px-6 py-6 text-center">
                    <div>
                      <p className="font-display text-base font-medium text-ink-muted">
                        Your workspace is ready
                      </p>
                      <p className="mx-auto mt-1 max-w-sm text-xs text-ink-faint">
                        Upload a file to see your chart and data preview.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            dataset && (
              <div className="card flex flex-1 flex-col items-center justify-center rounded-xl px-6 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
                  <Download size={24} />
                </div>
                <p className="font-display text-xl font-medium text-ink">
                  {dataset.rowCount.toLocaleString()} rows ready
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  from table &ldquo;{selectedTable || "data"}&rdquo;
                </p>
                <button
                  onClick={handleExportCSV}
                  className="btn-hover-border btn-hover-border-filled mt-5 inline-flex items-center gap-2 rounded-full bg-button px-5 py-2 text-sm font-medium text-button-text transition-colors hover:bg-button-hover"
                >
                  <Download size={16} />
                  Download CSV
                </button>
              </div>
            )
          )}
        </main>

        {/* Right — Chat (after upload) */}
        {!isConversionTool && (
          <div className="flex min-h-0 w-full shrink-0 flex-col pb-2 xl:h-full xl:w-[320px]">
            <AnimatePresence mode="wait">
              {showChat && dataset ? (
                <motion.div
                  key="chat-panel"
                  className="h-full min-h-[240px] xl:min-h-0"
                  {...chatPanelMotion}
                >
                  <ExplorerChatPanel
                    dataset={dataset}
                    chart={chart}
                    loading={loading}
                    onSendMessage={handleChatMessage}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="chat-placeholder"
                  className="h-full min-h-[180px] xl:min-h-0"
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <ChatPanelPlaceholder />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExplorerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      }
    >
      <ExplorerContent />
    </Suspense>
  );
}
