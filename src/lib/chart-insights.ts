import type { ChartResult, ParsedDataset } from "./types";
import { COUNT_VALUE } from "./chart-engine";

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface ChartSummary {
  chartType: string;
  title: string;
  xAxis: string;
  yAxis: string;
  dataPoints: ChartDataPoint[];
  totalRows: number;
  fileName: string;
}

export interface ChartInsightsResult {
  headline: string;
  summary: string;
  bullets: string[];
  notable?: string;
  source: "llm" | "local";
}

function extractFromBarLinePie(
  chart: ChartResult
): ChartDataPoint[] | null {
  const trace = chart.plotlyData[0] as Record<string, unknown> | undefined;
  if (!trace) return null;

  const x = trace.x as Plotly.Datum[] | undefined;
  const y = trace.y as Plotly.Datum[] | undefined;
  const labels = trace.labels as Plotly.Datum[] | undefined;
  const values = trace.values as Plotly.Datum[] | undefined;

  if (labels && values) {
    return labels.map((label, i) => ({
      label: String(label),
      value: Number(values[i]) || 0,
    }));
  }

  if (x && y) {
    return x.map((label, i) => ({
      label: String(label),
      value: Number(y[i]) || 0,
    }));
  }

  return null;
}

function extractFromHistogram(
  chart: ChartResult
): ChartDataPoint[] | null {
  const trace = chart.plotlyData[0] as Record<string, unknown> | undefined;
  if (!trace?.x) return null;

  const xValues = trace.x as number[];
  const bins = new Map<string, number>();
  for (const val of xValues) {
    const bucket = Math.floor(val / 10) * 10;
    const key = `${bucket}–${bucket + 10}`;
    bins.set(key, (bins.get(key) ?? 0) + 1);
  }

  return Array.from(bins.entries())
    .sort((a, b) => {
      const aStart = parseInt(a[0], 10);
      const bStart = parseInt(b[0], 10);
      return aStart - bStart;
    })
    .map(([label, value]) => ({ label, value }));
}

export function extractChartSummary(
  chart: ChartResult,
  dataset: ParsedDataset
): ChartSummary {
  const { spec } = chart;
  const yAxis =
    spec.y === COUNT_VALUE || !spec.y ? "Count" : spec.y;

  let dataPoints: ChartDataPoint[] = [];

  if (spec.type === "histogram") {
    dataPoints = extractFromHistogram(chart) ?? [];
  } else if (spec.type === "scatter") {
    const trace = chart.plotlyData[0] as Record<string, unknown> | undefined;
    const xs = (trace?.x as number[]) ?? [];
    const ys = (trace?.y as number[]) ?? [];
    dataPoints = [
      { label: "min", value: Math.min(...ys) },
      { label: "max", value: Math.max(...ys) },
      { label: "avg", value: ys.reduce((a, b) => a + b, 0) / (ys.length || 1) },
      { label: "points", value: xs.length },
    ];
  } else {
    dataPoints = extractFromBarLinePie(chart) ?? [];
  }

  return {
    chartType: spec.type,
    title: spec.title ?? `${spec.type} chart`,
    xAxis: spec.x ?? "category",
    yAxis,
    dataPoints: dataPoints.sort((a, b) => b.value - a.value),
    totalRows: dataset.rowCount,
    fileName: dataset.fileName,
  };
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toFixed(1);
}

function pct(part: number, total: number): string {
  if (total === 0) return "0%";
  return `${((part / total) * 100).toFixed(1)}%`;
}

export function generateLocalInsights(
  summary: ChartSummary
): ChartInsightsResult {
  const { dataPoints, chartType, xAxis, yAxis, title, totalRows } = summary;

  if (dataPoints.length === 0) {
    return {
      headline: "Not enough data to draw conclusions",
      summary: `The ${chartType} chart "${title}" doesn't have enough aggregated points to summarize.`,
      bullets: ["Try a different axis pairing or chart type."],
      source: "local",
    };
  }

  const total = dataPoints.reduce((s, d) => s + d.value, 0);
  const top = dataPoints[0];
  const second = dataPoints[1];
  const bottom = dataPoints[dataPoints.length - 1];

  const bullets: string[] = [];
  let notable: string | undefined;

  if (chartType === "scatter") {
    const min = dataPoints.find((d) => d.label === "min")?.value ?? 0;
    const max = dataPoints.find((d) => d.label === "max")?.value ?? 0;
    const avg = dataPoints.find((d) => d.label === "avg")?.value ?? 0;
    const points = dataPoints.find((d) => d.label === "points")?.value ?? 0;

    return {
      headline: `${yAxis} ranges from ${formatNumber(min)} to ${formatNumber(max)} across ${formatNumber(points)} points`,
      summary: `This scatter plot maps ${xAxis} against ${yAxis} from ${formatNumber(totalRows)} rows. Values cluster around ${formatNumber(avg)} on average.`,
      bullets: [
        `Spread: ${formatNumber(max - min)} between lowest and highest ${yAxis}`,
        `${formatNumber(points)} data points plotted`,
        `Based on ${formatNumber(totalRows)} total rows in the dataset`,
      ],
      notable:
        max > avg * 3
          ? `A high outlier pushes the maximum to ${formatNumber(max)} — well above the ${formatNumber(avg)} average.`
          : undefined,
      source: "local",
    };
  }

  if (chartType === "histogram") {
    const peak = [...dataPoints].sort((a, b) => b.value - a.value)[0];
    return {
      headline: `Most values fall in the ${peak.label} range`,
      summary: `The distribution of ${xAxis} across ${formatNumber(totalRows)} rows peaks around ${peak.label}, with ${formatNumber(peak.value)} records in that bucket.`,
      bullets: [
        `${dataPoints.length} value ranges represented`,
        `Peak bucket: ${peak.label} (${formatNumber(peak.value)} records)`,
        `Total records analyzed: ${formatNumber(totalRows)}`,
      ],
      source: "local",
    };
  }

  const topShare = pct(top.value, total);
  const leadRatio =
    second && second.value > 0
      ? (top.value / second.value).toFixed(1)
      : null;

  bullets.push(
    `${top.label} leads with ${formatNumber(top.value)} (${topShare} of total ${yAxis.toLowerCase()})`
  );

  if (second) {
    bullets.push(
      `${second.label} is second at ${formatNumber(second.value)} (${pct(second.value, total)})`
    );
  }

  if (dataPoints.length > 2) {
    bullets.push(
      `${bottom.label} is lowest among shown categories at ${formatNumber(bottom.value)}`
    );
  }

  bullets.push(
    `${dataPoints.length} categories shown from ${formatNumber(totalRows)} source rows`
  );

  if (leadRatio && parseFloat(leadRatio) >= 2) {
    notable = `${top.label} outpaces ${second!.label} by ${leadRatio}× — a clear gap at the top.`;
  } else if (parseFloat(topShare) >= 50) {
    notable = `${top.label} accounts for over half of all ${yAxis.toLowerCase()} — highly concentrated.`;
  }

  const chartLabel =
    chartType === "pie"
      ? "pie chart"
      : chartType === "line"
        ? "line chart"
        : "bar chart";

  return {
    headline: `${top.label} dominates ${yAxis.toLowerCase()} by ${topShare}`,
    summary: `This ${chartLabel} breaks down ${yAxis.toLowerCase()} by ${xAxis}. ${top.label} accounts for ${formatNumber(top.value)} of ${formatNumber(total)} total — the single largest share among ${dataPoints.length} categories.`,
    bullets: bullets.slice(0, 4),
    notable,
    source: "local",
  };
}

export async function fetchChartInsights(
  chart: ChartResult,
  dataset: ParsedDataset
): Promise<ChartInsightsResult> {
  const summary = extractChartSummary(chart, dataset);
  const res = await fetch("/api/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(summary),
  });

  if (!res.ok) {
    return generateLocalInsights(summary);
  }

  return (await res.json()) as ChartInsightsResult;
}
