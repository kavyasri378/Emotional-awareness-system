"use client";

import dynamic from "next/dynamic";
import { EMOTION_LABELS, EMOTIONS } from "@/utils/emotionMapper";
import {
  countTotalSamples,
  type EmotionCountMap,
  type EngagementMetrics,
  type TrendPoint,
} from "@/utils/engagementCalculator";

type EmotionDashboardProps = {
  emotionCounts: EmotionCountMap;
  metrics: EngagementMetrics;
  trendData: TrendPoint[];
};

const EmotionPieChart = dynamic(
  () => import("@/components/charts/EmotionPieChart"),
  {
    ssr: false,
    loading: () => (
      <div className="app-card-soft flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
        Rendering emotion chart...
      </div>
    ),
  },
);

const EmotionTrendChart = dynamic(
  () => import("@/components/charts/EmotionTrendChart"),
  {
    ssr: false,
    loading: () => (
      <div className="app-card-soft flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
        Rendering trend chart...
      </div>
    ),
  },
);

export default function EmotionDashboard({
  emotionCounts,
  metrics,
  trendData,
}: EmotionDashboardProps) {
  const totalSamples = countTotalSamples(emotionCounts);
  const pieData = EMOTIONS.map((emotion) => ({
    name: EMOTION_LABELS[emotion],
    value: emotionCounts[emotion],
    emotion,
  }));

  return (
    <section className="grid gap-4 xl:grid-cols-12">
      <article className="app-card p-4 sm:p-5 xl:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight">Live Emotion Distribution</h2>
          <span className="pill px-3 py-1 text-xs font-medium">
            {totalSamples} samples
          </span>
        </div>
        <div className="mt-4 h-[260px] sm:h-[300px]">
          <EmotionPieChart data={pieData} />
        </div>
      </article>

      <article className="app-card grid gap-3 p-4 sm:p-5 xl:col-span-5">
        <div>
          <h2 className="text-base font-bold tracking-tight">Classroom Snapshot</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Live indicators based on all emotion samples received this session.
          </p>
        </div>
        <MetricPill label="Engagement Score" value={`${metrics.engagement.toFixed(1)}%`} tone="emerald" />
        <MetricPill label="Confusion Percentage" value={`${metrics.confusion.toFixed(1)}%`} tone="amber" />
        <MetricPill label="Distracted Percentage" value={`${metrics.distracted.toFixed(1)}%`} tone="rose" />
      </article>

      <article className="app-card p-4 sm:p-5 xl:col-span-12">
        <h2 className="text-base font-bold tracking-tight">Emotion Trend (Last 60 Seconds)</h2>
        <div className="mt-4 h-[280px] sm:h-[320px]">
          <EmotionTrendChart trendData={trendData} />
        </div>
      </article>
    </section>
  );
}

type MetricPillProps = {
  label: string;
  value: string;
  tone: "emerald" | "amber" | "rose";
};

function MetricPill({ label, value, tone }: MetricPillProps) {
  const classes = {
    emerald: "border-[color:var(--success)]/35 bg-[color:var(--success)]/10",
    amber: "border-[color:var(--warning)]/35 bg-[color:var(--warning)]/10",
    rose: "border-[color:var(--danger)]/35 bg-[color:var(--danger)]/10",
  };

  return (
    <div className={`rounded-xl border px-3 py-3 ${classes[tone]}`}>
      <p className="text-xs uppercase tracking-[0.13em] text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}
