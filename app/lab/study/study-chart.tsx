"use client";

import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { s } from "@/lib/strings";

const GRID = "#e5e6eb";
// Same hue family as the app: grey for "photo only", brand blue for "with WTFood".
const BEFORE = "#8c8c8c";
const AFTER = "#2a78d6";

export function StudyChart({ data }: { data: { metric: string; before: number; after: number }[] }) {
  const t = s.studyResults;
  return (
    <figure className="card flex flex-col gap-3">
      <figcaption className="font-bold">{t.chart}</figcaption>
      <div style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="metric" stroke={GRID} tick={{ fill: "#8c8c8c", fontSize: 12 }} tickLine={false} />
            <YAxis domain={[0, 100]} unit=" %" stroke={GRID} tick={{ fill: "#8c8c8c", fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
            <Tooltip formatter={(v) => (typeof v === "number" ? `${v.toFixed(1)} %` : "")} contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 13 }} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
            <ReferenceLine y={85} stroke="#1f1f1f" strokeDasharray="4 4" label={{ value: s.dashboard.target(85), position: "insideTopRight", fontSize: 12 }} />
            <Bar dataKey="before" name={t.before} fill={BEFORE} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false} />
            <Bar dataKey="after" name={t.after} fill={AFTER} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
