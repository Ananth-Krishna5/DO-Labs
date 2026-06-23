import { NextResponse } from "next/server";
import {
  generateLocalInsights,
  type ChartSummary,
  type ChartInsightsResult,
} from "@/lib/chart-insights";

const SYSTEM_PROMPT = `You are a sharp data analyst writing chart commentary for a business audience.
Given aggregated chart statistics (not raw data), produce clear, specific insights.

Respond ONLY with valid JSON in this exact shape:
{
  "headline": "One punchy sentence capturing the main story (max 15 words)",
  "summary": "2-3 sentences explaining what the chart shows and why it matters",
  "bullets": ["3-4 specific bullet points with numbers", "each under 20 words"],
  "notable": "Optional one-sentence callout for an outlier, gap, or surprise — omit if nothing stands out"
}

Rules:
- Use exact numbers from the data provided
- Be direct and confident, not hedging
- No markdown, no preamble, no code fences
- Reference category names and values precisely`;

function buildUserPrompt(summary: ChartSummary): string {
  const points = summary.dataPoints
    .slice(0, 15)
    .map((d) => `  ${d.label}: ${d.value}`)
    .join("\n");

  return `Chart: "${summary.title}"
Type: ${summary.chartType}
X-axis: ${summary.xAxis}
Y-axis: ${summary.yAxis}
Total source rows: ${summary.totalRows}
File: ${summary.fileName}

Aggregated data points:
${points}`;
}

function parseLLMResponse(text: string): ChartInsightsResult | null {
  try {
    const cleaned = text.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    if (
      typeof parsed.headline === "string" &&
      typeof parsed.summary === "string" &&
      Array.isArray(parsed.bullets)
    ) {
      return {
        headline: parsed.headline,
        summary: parsed.summary,
        bullets: parsed.bullets.filter((b: unknown) => typeof b === "string"),
        notable:
          typeof parsed.notable === "string" ? parsed.notable : undefined,
        source: "llm",
      };
    }
  } catch {
    // fall through
  }
  return null;
}

async function fetchLLMInsights(
  summary: ChartSummary
): Promise<ChartInsightsResult | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: 0.4,
      max_tokens: 500,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(summary) },
      ],
    }),
  });

  if (!response.ok) return null;

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) return null;

  return parseLLMResponse(content);
}

export async function POST(request: Request) {
  try {
    const summary = (await request.json()) as ChartSummary;

    if (!summary?.dataPoints || !summary?.chartType) {
      return NextResponse.json(
        { error: "Invalid chart summary" },
        { status: 400 }
      );
    }

    const llmResult = await fetchLLMInsights(summary);
    const insights = llmResult ?? generateLocalInsights(summary);

    return NextResponse.json(insights);
  } catch {
    return NextResponse.json(
      { error: "Failed to generate insights" },
      { status: 500 }
    );
  }
}
