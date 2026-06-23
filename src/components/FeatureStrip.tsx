import { Shield, Zap, Globe } from "lucide-react";

const FEATURES = [
  {
    icon: Globe,
    title: "Free for everyone",
    description: "No signup required. Open the page, upload, and go.",
  },
  {
    icon: Shield,
    title: "Privacy-first",
    description: "Files are processed in your browser session and never stored.",
  },
  {
    icon: Zap,
    title: "Natural language",
    description: "Describe charts in plain English — no SQL or code needed.",
  },
];

export function FeatureStrip() {
  return (
    <section className="border-y border-border bg-surface-sunken/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-3">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="flex gap-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-raised text-accent shadow-sm">
              <feature.icon size={16} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink">{feature.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                {feature.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
