"use client";

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { type Emotion } from "@/utils/emotionMapper";

type PieDatum = {
  name: string;
  value: number;
  emotion: Emotion;
};

type EmotionPieChartProps = {
  data: PieDatum[];
};

const CHART_COLORS: Record<Emotion, string> = {
  angry: "#ef4444",
  disgust: "#84cc16",
  fear: "#f59e0b",
  happy: "#22c55e",
  sad: "#3b82f6",
  surprise: "#a855f7",
  neutral: "#64748b",
};

export default function EmotionPieChart({ data }: EmotionPieChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={95}
          paddingAngle={2}
          labelLine={false}
          isAnimationActive={true}
          animationDuration={300}
        >
          {data.map((entry) => (
            <Cell key={entry.name} fill={CHART_COLORS[entry.emotion]} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => `${Number(value ?? 0)}`}
          contentStyle={{
            borderRadius: "0.85rem",
            border: "1px solid var(--border)",
            background: "var(--chart-tooltip)",
            color: "var(--foreground)",
          }}
        />
        <Legend
          wrapperStyle={{
            fontSize: 12,
            color: "var(--muted-foreground)",
            paddingTop: 8,
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
