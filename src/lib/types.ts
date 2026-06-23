export type ToolId =
  | "csv-to-chart"
  | "excel-to-chart"
  | "json-to-chart"
  | "sqlite-to-chart"
  | "sqlite-to-csv";

export type FileFormat = "csv" | "json" | "excel" | "sqlite";

export interface ToolDefinition {
  id: ToolId;
  title: string;
  description: string;
  inputFormats: FileFormat[];
  outputType: "chart" | "csv" | "both";
  accent: string;
}

export interface DataColumn {
  name: string;
  type: "string" | "number" | "date" | "boolean";
}

export interface ParsedDataset {
  columns: DataColumn[];
  rows: Record<string, unknown>[];
  fileName: string;
  format: FileFormat;
  rowCount: number;
}

export interface ChartSpec {
  type: "bar" | "line" | "scatter" | "pie" | "histogram";
  x?: string;
  y?: string;
  color?: string;
  title?: string;
}

export interface ChartResult {
  spec: ChartSpec;
  plotlyData: Plotly.Data[];
  plotlyLayout: Partial<Plotly.Layout>;
}

export const TOOLS: ToolDefinition[] = [
  {
    id: "csv-to-chart",
    title: "CSV to Chart",
    description: "Upload a CSV file and describe the chart you want in plain English.",
    inputFormats: ["csv"],
    outputType: "chart",
    accent: "#0ea5e9",
  },
  {
    id: "excel-to-chart",
    title: "Excel to Chart",
    description: "Turn spreadsheets into interactive visualizations instantly.",
    inputFormats: ["excel"],
    outputType: "chart",
    accent: "#059669",
  },
  {
    id: "json-to-chart",
    title: "JSON to Chart",
    description: "Visualize structured JSON data without writing code.",
    inputFormats: ["json"],
    outputType: "chart",
    accent: "#d97706",
  },
  {
    id: "sqlite-to-chart",
    title: "SQLite to Chart",
    description: "Query and chart data from SQLite database files in your browser.",
    inputFormats: ["sqlite"],
    outputType: "chart",
    accent: "#7c3aed",
  },
  {
    id: "sqlite-to-csv",
    title: "SQLite to CSV",
    description: "Export SQLite tables to CSV format — processed locally, never uploaded.",
    inputFormats: ["sqlite"],
    outputType: "csv",
    accent: "#db2777",
  },
];

export const ACCEPTED_EXTENSIONS: Record<FileFormat, string[]> = {
  csv: [".csv", ".tsv", ".txt"],
  json: [".json"],
  excel: [".xlsx", ".xls"],
  sqlite: [".sqlite", ".sqlite3", ".db"],
};

export function getToolById(id: ToolId): ToolDefinition | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function detectFormat(fileName: string): FileFormat | null {
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
  for (const [format, extensions] of Object.entries(ACCEPTED_EXTENSIONS)) {
    if (extensions.includes(ext)) return format as FileFormat;
  }
  return null;
}
