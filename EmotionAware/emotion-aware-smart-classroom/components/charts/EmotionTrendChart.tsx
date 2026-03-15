"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type TrendPoint } from "@/utils/engagementCalculator";

type EmotionTrendChartProps = {
  trendData: TrendPoint[];
};

export default function EmotionTrendChart({ trendData }: EmotionTrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={trendData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="time"
          stroke="var(--chart-muted)"
          tick={{ fontSize: 12, fill: "var(--chart-muted)" }}
        />
        <YAxis
          domain={[0, 100]}
          stroke="var(--chart-muted)"
          tick={{ fontSize: 12, fill: "var(--chart-muted)" }}
          tickFormatter={(value) => `${value}%`}
        />
        <Tooltip
          formatter={(value) => `${Number(value ?? 0).toFixed(1)}%`}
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
        <Line
          type="monotone"
          dataKey="engagement"
          stroke="#22c55e"
          strokeWidth={2}
          dot={false}
          isAnimationActive={true}
          animationDuration={300}
        />
        <Line
          type="monotone"
          dataKey="confusion"
          stroke="#f59e0b"
          strokeWidth={2}
          dot={false}
          isAnimationActive={true}
          animationDuration={300}
        />
        <Line
          type="monotone"
          dataKey="distracted"
          stroke="#ef4444"
          strokeWidth={2}
          dot={false}
          isAnimationActive={true}
          animationDuration={300}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
