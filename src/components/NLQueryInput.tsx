"use client";

import { useState } from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import { EXAMPLE_QUERIES } from "@/lib/chart-engine";

interface NLQueryInputProps {
  onSubmit: (query: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function NLQueryInput({
  onSubmit,
  disabled,
  placeholder = "Describe the chart you want…",
}: NLQueryInputProps) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && !disabled) {
      onSubmit(query.trim());
    }
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="relative">
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-accent">
            <Sparkles size={16} />
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full rounded-xl border border-border bg-surface-raised py-2.5 pl-10 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          disabled={disabled || !query.trim()}
          className="btn-hover-border btn-hover-border-filled flex w-full items-center justify-center gap-1.5 rounded-xl bg-button py-2.5 text-sm font-medium text-button-text hover:bg-button-hover disabled:opacity-40"
        >
          Generate
          <ArrowRight size={14} />
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {EXAMPLE_QUERIES.slice(0, 3).map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setQuery(example);
              if (!disabled) onSubmit(example);
            }}
            disabled={disabled}
            className="btn-hover-border rounded-full bg-surface-sunken px-2.5 py-1 text-xs text-ink-muted hover:text-ink disabled:opacity-50"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
