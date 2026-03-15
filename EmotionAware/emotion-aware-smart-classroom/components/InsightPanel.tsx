"use client";

import {
  buildInsightMessages,
  type EngagementMetrics,
} from "@/utils/engagementCalculator";

type InsightPanelProps = {
  metrics: EngagementMetrics;
  title?: string;
};

export default function InsightPanel({ metrics, title = "AI Teaching Insights" }: InsightPanelProps) {
  const insights = buildInsightMessages(metrics);

  return (
    <section className="app-card p-4 sm:p-5">
      <h2 className="text-base font-bold tracking-tight">{title}</h2>
      {insights.length > 0 ? (
        <ul className="mt-3 grid gap-2">
          {insights.map((insight, index) => (
            <li key={insight} className="app-card-soft flex gap-3 px-3 py-3 text-sm">
              <span className="brand-chip mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                {index + 1}
              </span>
              <span>{insight}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="app-card-soft mt-4 px-3 py-3 text-sm text-[var(--muted-foreground)]">
          Session is stabilizing. Start detection to generate teaching recommendations.
        </div>
      )}
    </section>
  );
}
