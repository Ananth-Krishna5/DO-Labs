import type { ChartResult, ChartSpec, DataColumn, ParsedDataset } from "./types";

export const COUNT_VALUE = "__count__";

export const CHART_TYPE_OPTIONS: { value: ChartSpec["type"]; label: string }[] = [
  { value: "bar", label: "Bar" },
  { value: "line", label: "Line" },
  { value: "pie", label: "Pie" },
  { value: "scatter", label: "Scatter" },
  { value: "histogram", label: "Histogram" },
];

const CHART_KEYWORDS: Record<ChartSpec["type"], string[]> = {
  bar: ["bar", "column", "bars", "histogram compare"],
  line: ["line", "trend", "time series", "over time", "timeline"],
  scatter: ["scatter", "correlation", "relationship", "vs", "versus"],
  pie: ["pie", "donut", "proportion", "percentage", "share", "distribution"],
  histogram: ["histogram", "frequency", "distribution of"],
};

const ID_LIKE_PATTERNS = [
  /^id$/i,
  /_id$/i,
  /^uuid$/i,
  /guid/i,
  /email/i,
  /phone/i,
  /^ord[-_]?/i,
  /order[-_]?id/i,
  /order[-_]?num/i,
  /invoice/i,
  /transaction/i,
  /sku/i,
];

const SEMANTIC_CATEGORY_PATTERNS = [
  /categor/i,
  /region/i,
  /status/i,
  /type$/i,
  /country/i,
  /city/i,
  /state/i,
  /department/i,
  /segment/i,
  /group/i,
  /brand/i,
  /product/i,
  /channel/i,
];

const SEMANTIC_VALUE_PATTERNS = [
  /amount/i,
  /revenue/i,
  /sales/i,
  /price/i,
  /cost/i,
  /total/i,
  /quantity/i,
  /qty/i,
  /count/i,
  /value/i,
  /profit/i,
];

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[_-]/g, " ");
}

function isIdLikeColumn(name: string): boolean {
  const n = normalizeName(name);
  return ID_LIKE_PATTERNS.some((p) => p.test(n) || p.test(name));
}

function getCardinality(rows: Record<string, unknown>[], col: string): number {
  return new Set(rows.map((r) => String(r[col] ?? ""))).size;
}

function findColumnExact(query: string, columns: DataColumn[]): string | undefined {
  const q = query.toLowerCase();
  const sorted = [...columns].sort((a, b) => b.name.length - a.name.length);
  for (const col of sorted) {
    const name = normalizeName(col.name);
    if (q.includes(name) || q.includes(col.name.toLowerCase())) {
      return col.name;
    }
  }
  return undefined;
}

function findColumnFuzzy(query: string, columns: DataColumn[]): string | undefined {
  const exact = findColumnExact(query, columns);
  if (exact) return exact;

  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  let best: { name: string; score: number } | undefined;

  for (const col of columns) {
    const colNorm = normalizeName(col.name);
    let score = 0;

    for (const word of words) {
      const stem = word.replace(/ies$/, "y").replace(/s$/, "");
      if (colNorm.includes(word) || colNorm.includes(stem)) score += 3;
      if (word.includes(colNorm) || stem.includes(colNorm)) score += 2;
    }

    for (const pattern of SEMANTIC_CATEGORY_PATTERNS) {
      if (pattern.test(col.name) && /categor|region|type|status|segment/i.test(query)) {
        score += 4;
      }
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { name: col.name, score };
    }
  }

  return best?.name;
}

function detectChartType(query: string): ChartSpec["type"] {
  const q = query.toLowerCase();
  for (const [type, keywords] of Object.entries(CHART_KEYWORDS)) {
    if (keywords.some((kw) => q.includes(kw))) {
      return type as ChartSpec["type"];
    }
  }
  return "bar";
}

function scoreCategoryColumn(
  col: DataColumn,
  dataset: ParsedDataset
): number {
  const cardinality = getCardinality(dataset.rows, col.name);
  const rowCount = dataset.rowCount;
  const ratio = cardinality / Math.max(rowCount, 1);

  let score = 0;

  if (isIdLikeColumn(col.name)) score -= 50;
  if (SEMANTIC_CATEGORY_PATTERNS.some((p) => p.test(col.name))) score += 20;

  // Prefer low-cardinality columns for grouping
  if (ratio <= 0.05) score += 30;
  else if (ratio <= 0.2) score += 20;
  else if (ratio <= 0.5) score += 10;
  else if (ratio > 0.8) score -= 25;

  if (col.type === "date") score += 5;
  if (col.type === "boolean") score += 8;

  return score;
}

function scoreNumericColumn(col: DataColumn, query?: string): number {
  let score = 0;
  if (SEMANTIC_VALUE_PATTERNS.some((p) => p.test(col.name))) score += 15;
  if (isIdLikeColumn(col.name)) score -= 30;
  if (query) {
    const q = query.toLowerCase();
    const name = normalizeName(col.name);
    if (q.includes(name)) score += 20;
    for (const pattern of SEMANTIC_VALUE_PATTERNS) {
      if (pattern.test(col.name) && pattern.test(query)) score += 10;
    }
  }
  return score;
}

export function pickBestCategoryColumn(
  dataset: ParsedDataset,
  query?: string
): string | undefined {
  const { columns } = dataset;
  const candidates = columns.filter(
    (c) => c.type === "string" || c.type === "date" || c.type === "boolean"
  );

  if (query) {
    const fromQuery = findColumnFuzzy(query, candidates);
    if (fromQuery && !isIdLikeColumn(fromQuery)) return fromQuery;
  }

  const ranked = [...candidates].sort(
    (a, b) => scoreCategoryColumn(b, dataset) - scoreCategoryColumn(a, dataset)
  );

  return ranked[0]?.name ?? candidates.find((c) => !isIdLikeColumn(c.name))?.name;
}

export function pickBestNumericColumn(
  dataset: ParsedDataset,
  exclude?: string,
  query?: string
): string | undefined {
  const candidates = dataset.columns.filter(
    (c) => c.type === "number" && c.name !== exclude
  );

  const ranked = [...candidates].sort(
    (a, b) => scoreNumericColumn(b, query) - scoreNumericColumn(a, query)
  );

  return ranked[0]?.name;
}

export function suggestDefaultSpec(dataset: ParsedDataset): ChartSpec {
  const x = pickBestCategoryColumn(dataset);
  const y = pickBestNumericColumn(dataset, x);

  return {
    type: "bar",
    x,
    y: y ?? COUNT_VALUE,
    title: x ? `${x} overview` : "Chart",
  };
}

export function parseNaturalLanguageQuery(
  query: string,
  dataset: ParsedDataset
): ChartSpec {
  const { columns } = dataset;
  const type = detectChartType(query);

  const numericCols = columns.filter((c) => c.type === "number");

  let x: string | undefined;
  let y: string | undefined;

  if (type === "histogram") {
    x =
      findColumnExact(query, numericCols) ??
      pickBestNumericColumn(dataset, undefined, query) ??
      numericCols[0]?.name;
  } else if (type === "scatter") {
    x =
      findColumnFuzzy(query, numericCols) ??
      pickBestNumericColumn(dataset, undefined, query);
    y =
      numericCols.find((c) => c.name !== x && scoreNumericColumn(c, query) > 0)
        ?.name ??
      numericCols.find((c) => c.name !== x)?.name;
  } else if (type === "pie") {
    x = pickBestCategoryColumn(dataset, query);
    y = pickBestNumericColumn(dataset, x, query) ?? COUNT_VALUE;
  } else {
    x = pickBestCategoryColumn(dataset, query);
    const yFromQuery = findColumnFuzzy(
      query,
      numericCols.filter((c) => c.name !== x)
    );
    y = yFromQuery ?? pickBestNumericColumn(dataset, x, query) ?? COUNT_VALUE;
  }

  const title = query.trim() || `${type} chart`;

  return { type, x, y, title };
}

function aggregateData(
  rows: Record<string, unknown>[],
  xCol: string,
  yCol: string
): { labels: string[]; values: number[] } {
  const map = new Map<string, number>();

  for (const row of rows) {
    const xVal = String(row[xCol] ?? "Unknown");
    const yVal = Number(row[yCol]) || 0;
    map.set(xVal, (map.get(xVal) ?? 0) + yVal);
  }

  const entries = Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 50);

  return {
    labels: entries.map(([k]) => k),
    values: entries.map(([, v]) => v),
  };
}

function countByCategory(
  rows: Record<string, unknown>[],
  xCol: string
): { labels: string[]; values: number[] } {
  const counts = new Map<string, number>();
  rows.forEach((r) => {
    const k = String(r[xCol] ?? "Unknown");
    counts.set(k, (counts.get(k) ?? 0) + 1);
  });

  const entries = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30);

  return {
    labels: entries.map(([k]) => k),
    values: entries.map(([, v]) => v),
  };
}

export function generateChart(
  spec: ChartSpec,
  dataset: ParsedDataset
): ChartResult {
  const { rows, columns } = dataset;
  const xCol = spec.x ?? columns[0]?.name ?? "x";
  const useCount = spec.y === COUNT_VALUE || !spec.y;
  const yCol = useCount ? undefined : spec.y;

  const layout: Partial<Plotly.Layout> = {
    title: { text: spec.title, font: { family: "Instrument Sans, sans-serif", size: 14 } },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { family: "Instrument Sans, sans-serif", color: "#4a3728" },
    margin: { t: 40, r: 16, b: 48, l: 52 },
    xaxis: { gridcolor: "#c9b99e", zerolinecolor: "#b5a588" },
    yaxis: { gridcolor: "#c9b99e", zerolinecolor: "#b5a588" },
    colorway: ["#4a3728", "#8b6f47", "#c9a87c", "#6b5644", "#b5a588"],
  };

  let plotlyData: Plotly.Data[];

  switch (spec.type) {
    case "pie": {
      const catCol = xCol;
      if (!useCount && yCol) {
        const { labels, values } = aggregateData(rows, catCol, yCol);
        plotlyData = [
          {
            type: "pie",
            labels,
            values,
            hole: 0.4,
            textinfo: "label+percent",
            marker: { line: { color: "#fff", width: 2 } },
          },
        ];
      } else {
        const { labels, values } = countByCategory(rows, catCol);
        plotlyData = [
          {
            type: "pie",
            labels,
            values,
            hole: 0.4,
            textinfo: "label+percent",
            marker: { line: { color: "#fff", width: 2 } },
          },
        ];
      }
      break;
    }

    case "scatter": {
      const xNum = xCol;
      const yNum = yCol ?? columns.filter((c) => c.type === "number").find((c) => c.name !== xNum)?.name ?? xCol;
      plotlyData = [
        {
          type: "scatter",
          mode: "markers",
          x: rows.map((r) => Number(r[xNum]) || 0),
          y: rows.map((r) => Number(r[yNum]) || 0),
          marker: { size: 8, opacity: 0.7, color: "#0ea5e9" },
        },
      ];
      layout.xaxis = { ...layout.xaxis, title: { text: xNum } };
      layout.yaxis = { ...layout.yaxis, title: { text: yNum } };
      break;
    }

    case "line": {
      const sorted = [...rows].sort((a, b) =>
        String(a[xCol]).localeCompare(String(b[xCol]))
      );
      if (!useCount && yCol) {
        plotlyData = [
          {
            type: "scatter",
            mode: "lines+markers",
            x: sorted.map((r) => r[xCol] as Plotly.Datum),
            y: sorted.map((r) => Number(r[yCol]) || 0),
            line: { color: "#0ea5e9", width: 2 },
            marker: { size: 4 },
          },
        ];
        layout.yaxis = { ...layout.yaxis, title: { text: yCol } };
      } else if (!useCount) {
        plotlyData = [
          {
            type: "scatter",
            mode: "lines+markers",
            x: sorted.map((_, i) => i),
            y: sorted.map((r) => Number(r[xCol]) || 0),
            line: { color: "#0ea5e9", width: 2 },
          },
        ];
      } else {
        const { labels, values } = countByCategory(sorted, xCol);
        plotlyData = [
          {
            type: "scatter",
            mode: "lines+markers",
            x: labels,
            y: values,
            line: { color: "#0ea5e9", width: 2 },
            marker: { size: 4 },
          },
        ];
        layout.yaxis = { ...layout.yaxis, title: { text: "Count" } };
      }
      layout.xaxis = { ...layout.xaxis, title: { text: xCol } };
      break;
    }

    case "histogram": {
      const col = xCol;
      plotlyData = [
        {
          type: "histogram",
          x: rows.map((r) => Number(r[col]) || 0),
          marker: { color: "#0ea5e9", opacity: 0.85 },
          nbinsx: 30,
        } as Plotly.Data,
      ];
      layout.xaxis = { ...layout.xaxis, title: { text: col } };
      break;
    }

    case "bar":
    default: {
      if (!useCount && yCol) {
        const { labels, values } = aggregateData(rows, xCol, yCol);
        plotlyData = [
          {
            type: "bar",
            x: labels,
            y: values,
            marker: { color: "#0ea5e9", opacity: 0.9 },
          },
        ];
        layout.xaxis = { ...layout.xaxis, title: { text: xCol } };
        layout.yaxis = { ...layout.yaxis, title: { text: yCol } };
      } else {
        const { labels, values } = countByCategory(rows, xCol);
        plotlyData = [
          {
            type: "bar",
            x: labels,
            y: values,
            marker: { color: "#0ea5e9", opacity: 0.9 },
          },
        ];
        layout.xaxis = { ...layout.xaxis, title: { text: xCol } };
        layout.yaxis = { ...layout.yaxis, title: { text: "Count" } };
      }
      break;
    }
  }

  return { spec, plotlyData, plotlyLayout: layout };
}

export const EXAMPLE_QUERIES = [
  "Show sales by region as a bar chart",
  "Plot revenue over time as a line chart",
  "Compare categories with a pie chart",
  "Show correlation between price and quantity",
  "Distribution of ages as a histogram",
];
