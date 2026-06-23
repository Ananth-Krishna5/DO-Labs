import Papa from "papaparse";
import * as XLSX from "xlsx";
import initSqlJs, { Database } from "sql.js";
import type { DataColumn, FileFormat, ParsedDataset } from "./types";

export type SqliteDatabase = Database;

export interface SqliteParseResult extends ParsedDataset {
  tables: string[];
  db: SqliteDatabase;
}

function inferType(values: unknown[]): DataColumn["type"] {
  const sample = values.filter((v) => v != null && v !== "").slice(0, 100);
  if (sample.length === 0) return "string";

  const allNumbers = sample.every((v) => {
    if (typeof v === "number") return true;
    const n = Number(String(v).replace(/,/g, ""));
    return !isNaN(n) && String(v).trim() !== "";
  });
  if (allNumbers) return "number";

  const allDates = sample.every((v) => !isNaN(Date.parse(String(v))));
  if (allDates) return "date";

  const allBool = sample.every((v) =>
    ["true", "false", "0", "1", "yes", "no"].includes(String(v).toLowerCase())
  );
  if (allBool) return "boolean";

  return "string";
}

function buildColumns(rows: Record<string, unknown>[]): DataColumn[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((name) => ({
    name,
    type: inferType(rows.map((r) => r[name])),
  }));
}

export async function parseCSV(file: File): Promise<ParsedDataset> {
  const text = await file.text();
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  const rows = result.data.filter((row) =>
    Object.values(row).some((v) => v != null && v !== "")
  );

  return {
    columns: buildColumns(rows),
    rows,
    fileName: file.name,
    format: "csv",
    rowCount: rows.length,
  };
}

export async function parseJSON(file: File): Promise<ParsedDataset> {
  const text = await file.text();
  const parsed = JSON.parse(text);

  let rows: Record<string, unknown>[];

  if (Array.isArray(parsed)) {
    rows = parsed.map((item) =>
      typeof item === "object" && item !== null
        ? (item as Record<string, unknown>)
        : { value: item }
    );
  } else if (typeof parsed === "object" && parsed !== null) {
    const keys = Object.keys(parsed);
    const firstArrayKey = keys.find((k) => Array.isArray(parsed[k]));
    if (firstArrayKey) {
      rows = (parsed[firstArrayKey] as unknown[]).map((item) =>
        typeof item === "object" && item !== null
          ? (item as Record<string, unknown>)
          : { value: item }
      );
    } else {
      rows = [parsed as Record<string, unknown>];
    }
  } else {
    rows = [{ value: parsed }];
  }

  return {
    columns: buildColumns(rows),
    rows,
    fileName: file.name,
    format: "json",
    rowCount: rows.length,
  };
}

export async function parseExcel(file: File): Promise<ParsedDataset> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return {
    columns: buildColumns(rows),
    rows,
    fileName: file.name,
    format: "excel",
    rowCount: rows.length,
  };
}

export async function parseSQLite(
  file: File,
  tableName?: string
): Promise<SqliteParseResult> {
  const SQL = await initSqlJs({
    locateFile: (file) => `https://sql.js.org/dist/${file}`,
  });

  const buffer = await file.arrayBuffer();
  const db = new SQL.Database(new Uint8Array(buffer));

  const tablesResult = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
  );
  const tables =
    tablesResult[0]?.values.map((row) => String(row[0])) ?? [];

  const targetTable = tableName ?? tables[0];
  if (!targetTable) {
    throw new Error("No tables found in SQLite file");
  }

  const result = db.exec(`SELECT * FROM "${targetTable}" LIMIT 10000`);
  if (!result[0]) {
    throw new Error(`Table "${targetTable}" is empty or inaccessible`);
  }

  const colNames = result[0].columns;
  const rows = result[0].values.map((row) => {
    const obj: Record<string, unknown> = {};
    colNames.forEach((col, i) => {
      obj[col] = row[i];
    });
    return obj;
  });

  return {
    columns: buildColumns(rows),
    rows,
    fileName: file.name,
    format: "sqlite",
    rowCount: rows.length,
    tables,
    db,
  };
}

export async function sqliteToCSV(
  db: SqliteDatabase,
  tableName: string
): Promise<string> {
  const result = db.exec(`SELECT * FROM "${tableName}"`);
  if (!result[0]) return "";

  const { columns, values } = result[0];
  const header = columns.map((c) => `"${c}"`).join(",");
  const body = values
    .map((row) =>
      row
        .map((cell) => {
          if (cell == null) return "";
          const str = String(cell);
          return str.includes(",") || str.includes('"')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(",")
    )
    .join("\n");

  return `${header}\n${body}`;
}

export async function parseFile(
  file: File,
  format: FileFormat,
  tableName?: string
): Promise<ParsedDataset> {
  switch (format) {
    case "csv":
      return parseCSV(file);
    case "json":
      return parseJSON(file);
    case "excel":
      return parseExcel(file);
    case "sqlite":
      return parseSQLite(file, tableName);
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

export function exportToCSV(dataset: ParsedDataset): string {
  const headers = dataset.columns.map((c) => c.name);
  const headerLine = headers.map((h) => `"${h}"`).join(",");
  const body = dataset.rows
    .map((row) =>
      headers
        .map((h) => {
          const val = row[h];
          if (val == null) return "";
          const str = String(val);
          return str.includes(",") || str.includes('"')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(",")
    )
    .join("\n");
  return `${headerLine}\n${body}`;
}

export function downloadFile(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
