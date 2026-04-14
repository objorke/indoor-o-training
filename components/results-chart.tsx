"use client"

import type { Course, Result } from "@/lib/models";
import { calculateTrainingTotalTime } from "@/lib/utils";
import { formatTimeShort } from "@/lib/time-utils";
import { Brain } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer, Tooltip } from "recharts";

const SERIES_COLORS = ["#60a5fa", "#34d399", "#f472b6", "#a78bfa", "#fb923c"];

function formatMinutes(val: number): string {
  return `${Math.round(val)}`;
}

interface TooltipEntry {
  name: string;
  value: number;
  color: string;
  payload: Record<string, unknown>;
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipEntry[]; label?: string }) {
  if (!active || !payload?.length) return null;

  return (
    <div
      style={{
        background: "#1c1c1e",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "6px",
        padding: "8px 12px",
        fontSize: "12px",
      }}
    >
      <div style={{ color: "#6b7280", marginBottom: "4px", fontSize: "11px" }}>{label}</div>
      {payload.map((entry) => {
        const thinkingMs = entry.payload[`${entry.name}__thinking`] as number;
        const totalMs = entry.payload[`${entry.name}__total`] as number;
        return (
          <div key={entry.name} style={{ display: "flex", alignItems: "center", gap: "6px", color: "#e5e7eb" }}>
            <span style={{ color: entry.color }}>{entry.name}</span>
            <span>{formatTimeShort(totalMs)}</span>
            <span style={{ display: "flex", alignItems: "center", gap: "3px", color: "#9ca3af" }}>
              <Brain size={11} />
              {formatTimeShort(thinkingMs)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface ResultsChartProps {
  results: Result[];
  course: Course;
}

export function ResultsChart({ results, course }: ResultsChartProps) {
  if (results.length < 2) return null;

  const runnerNames = Array.from(new Set(results.map((r) => r.runnerName || "—")));
  const allDays = [...new Set(results.map((r) => r.date.slice(0, 10)))].sort();

  const data = allDays.map((day) => {
    const point: Record<string, unknown> = {
      date: new Date(day).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    };
    for (const runner of runnerNames) {
      const runsOnDay = results.filter(
        (r) => r.date.slice(0, 10) === day && (r.runnerName || "—") === runner,
      );
      if (runsOnDay.length > 0) {
        const bestRun = runsOnDay.reduce((best, r) =>
          calculateTrainingTotalTime(r.legs, course.validRoutes) <
          calculateTrainingTotalTime(best.legs, course.validRoutes)
            ? r
            : best,
        );
        const totalMs = calculateTrainingTotalTime(bestRun.legs, course.validRoutes);
        const thinkingMs = bestRun.legs.reduce((acc, leg) => acc + (leg.thinkingTime || 0), 0);
        point[runner] = totalMs / 60000;
        point[`${runner}__total`] = totalMs;
        point[`${runner}__thinking`] = thinkingMs;
      }
    }
    return point;
  });

  const allValues = data.flatMap((point) =>
    runnerNames.map((name) => point[name] as number | undefined).filter((v): v is number => v !== undefined),
  );
  const yMin = allValues.length > 0 ? Math.floor(Math.min(...allValues)) : "auto";
  const yMax = allValues.length > 0 ? Math.ceil(Math.max(...allValues)) : "auto";

  const multiRunner = runnerNames.length > 1;

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: multiRunner ? 24 : 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#6b7280", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fill: "#6b7280", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={formatMinutes}
            width={34}
            domain={[yMin, yMax]}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ stroke: "rgba(255,255,255,0.08)" }} />
          {runnerNames.map((name, i) => (
            <Line
              key={name}
              type="monotone"
              dataKey={name}
              stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
              strokeWidth={2}
              dot={{ r: 3, fill: SERIES_COLORS[i % SERIES_COLORS.length], strokeWidth: 0 }}
              activeDot={{ r: 4, strokeWidth: 0 }}
              connectNulls
            />
          ))}
          {multiRunner && (
            <Legend
              layout="horizontal"
              align="center"
              verticalAlign="top"
              iconType="circle"
              iconSize={6}
              wrapperStyle={{ fontSize: "11px", color: "#9ca3af" }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
