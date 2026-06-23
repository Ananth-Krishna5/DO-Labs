import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ToolCard } from "@/components/ToolCard";
import { FeatureStrip } from "@/components/FeatureStrip";
import { TOOLS } from "@/lib/types";

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-grid relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-surface" />

        <div className="relative mx-auto max-w-6xl px-6 pb-16 pt-16 sm:pt-24">
          <div className="max-w-2xl animate-fade-up">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Public · Free · No signup
            </p>
            <h1 className="font-display text-5xl font-medium leading-[1.1] tracking-tight text-ink sm:text-6xl">
              Turn your data into charts, instantly
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-muted">
              Upload CSV, Excel, JSON, or SQLite files and describe what you want
              to see. Our Data Explorer Agent handles the rest — right in your
              browser.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/explorer"
                className="btn-hover-border btn-hover-border-filled inline-flex items-center gap-2 rounded-full bg-button px-6 py-2.5 text-sm font-medium text-button-text hover:bg-button-hover"
              >
                Start exploring
                <ArrowRight size={16} />
              </Link>
              <Link
                href="#tools"
                className="btn-hover-border inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium text-ink-muted hover:text-ink"
              >
                Browse tools
              </Link>
            </div>
          </div>
        </div>
      </section>

      <FeatureStrip />

      {/* Tools Grid */}
      <section id="tools" className="mx-auto max-w-6xl px-6 py-20">
        <div className="mb-10 animate-fade-up delay-1">
          <h2 className="font-display text-3xl font-medium tracking-tight text-ink">
            Data tools
          </h2>
          <p className="mt-2 text-ink-muted">
            Kanaries-inspired utilities, unified in one intelligent workspace.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-surface-sunken/50">
        <div className="mx-auto max-w-6xl px-6 py-16 text-center">
          <h2 className="font-display text-2xl font-medium text-ink">
            Ready to explore your data?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Files are processed locally in your session. Nothing is stored on our
            servers.
          </p>
          <Link
            href="/explorer"
            className="btn-hover-border btn-hover-border-filled mt-6 inline-flex items-center gap-2 rounded-full bg-button px-6 py-2.5 text-sm font-medium text-button-text hover:bg-button-hover"
          >
            Open Data Explorer
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <p className="text-xs text-ink-faint">
            © {new Date().getFullYear()} DataObserve
          </p>
          <p className="text-xs text-ink-faint">
            Data Explorer Agent · v0.1 MVP
          </p>
        </div>
      </footer>
    </>
  );
}
