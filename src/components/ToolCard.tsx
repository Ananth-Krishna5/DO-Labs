import Link from "next/link";
import { ArrowUpRight, FileSpreadsheet, Database, Braces, Table2 } from "lucide-react";
import type { ToolDefinition } from "@/lib/types";
import clsx from "clsx";

const ICONS: Record<string, React.ReactNode> = {
  "csv-to-chart": <Table2 size={20} strokeWidth={1.75} />,
  "excel-to-chart": <FileSpreadsheet size={20} strokeWidth={1.75} />,
  "json-to-chart": <Braces size={20} strokeWidth={1.75} />,
  "sqlite-to-chart": <Database size={20} strokeWidth={1.75} />,
  "sqlite-to-csv": <Database size={20} strokeWidth={1.75} />,
};

interface ToolCardProps {
  tool: ToolDefinition;
  index: number;
}

export function ToolCard({ tool, index }: ToolCardProps) {
  return (
    <Link
      href={`/explorer?tool=${tool.id}`}
      className={clsx(
        "group relative flex flex-col card rounded-2xl p-6",
        "transition-all duration-300 hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]",
        "animate-fade-up",
        `delay-${Math.min(index + 1, 6)}`
      )}
    >
      <div
        className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
        style={{ backgroundColor: `${tool.accent}14`, color: tool.accent }}
      >
        {ICONS[tool.id]}
      </div>

      <h3 className="font-display text-xl font-medium tracking-tight text-ink">
        {tool.title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
        {tool.description}
      </p>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-faint">
          {tool.outputType === "csv" ? "Export" : "Visualize"}
        </span>
        <span
          className="flex items-center gap-1 text-sm font-medium transition-transform duration-300 group-hover:translate-x-0.5"
          style={{ color: tool.accent }}
        >
          Open
          <ArrowUpRight size={14} />
        </span>
      </div>
    </Link>
  );
}
