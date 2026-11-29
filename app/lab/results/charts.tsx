"use client";

import { useRef } from "react";
import { Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RunApproach } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";
import { APPROACH_COLORS } from "../runs/approach-pill";

const INK = "#1f1f1f";
const MUTED = "#8c8c8c";
const GRID = "#e5e6eb";
const FONT = "Manrope, system-ui, sans-serif";
const axis = { stroke: GRID, tick: { fill: MUTED, fontSize: 12 }, tickLine: false } as const;
const pctLabel = (v: unknown) => (typeof v === "number" ? `${v.toFixed(1)} %` : "");

// The chart's SVG as a file: for the report (SVG stays sharp, PNG for Word).
function download(container: HTMLDivElement | null, name: string, type: "svg" | "png") {
  const svg = container?.querySelector("svg.recharts-surface");
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.getBoundingClientRect();
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("font-family", FONT);
  const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  bg.setAttribute("width", "100%");
  bg.setAttribute("height", "100%");
  bg.setAttribute("fill", "#ffffff");
  clone.insertBefore(bg, clone.firstChild);
  const text = new XMLSerializer().serializeToString(clone);
  const save = (href: string, ext: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = `${name}.${ext}`;
    a.click();
  };
  const svgUrl = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  if (type === "svg") {
    save(svgUrl, "svg");
    setTimeout(() => URL.revokeObjectURL(svgUrl), 1000);
    return;
  }
  const img = new Image();
  img.onload = () => {
    const scale = 3;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(svgUrl);
    save(canvas.toDataURL("image/png"), "png");
  };
  img.src = svgUrl;
}

export function Frame({ title, name, height, children }: { title: string; name: string; height: number; children: React.ReactElement }) {
  const ref = useRef<HTMLDivElement>(null);
  const button = (type: "svg" | "png", label: string) => (
    <button type="button" onClick={() => download(ref.current, name, type)} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold ring-1 ring-line">
      <Download size={14} /> {label}
    </button>
  );
  return (
    <figure className="card flex min-w-0 flex-col gap-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">{title}</span>
        <span className="flex gap-2">
          {button("svg", s.dashboard.downloadSvg)}
          {button("png", s.dashboard.downloadPng)}
        </span>
      </figcaption>
      <div ref={ref} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export type ChartData = {
  approaches: RunApproach[];
  // Values in percent (0–100) or null.
  safety: { approach: RunApproach; value: number | null }[];
  quality: ({ metric: string } & Partial<Record<RunApproach, number | null>>)[];
  latency: { approach: RunApproach; median: number | null; p95: number | null }[];
  byRestriction: ({ restriction: string } & Partial<Record<RunApproach, number | null>>)[];
};

const tooltip = {
  cursor: { fill: "rgba(0,0,0,0.04)" },
  contentStyle: { borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 13 },
} as const;

export function Charts({ data }: { data: ChartData }) {
  const label = (a: RunApproach) => s.runs.short[a];
  const series = data.approaches;
  const safety = data.safety.map((d) => ({ ...d, name: label(d.approach) }));
  const latency = data.latency.filter((d) => d.median !== null).map((d) => ({ ...d, name: label(d.approach) }));
  const legend = { iconType: "circle" as const, wrapperStyle: { fontSize: 13, color: INK } };

  return (
    <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <Frame title={s.dashboard.charts.safety} name="safety-recall" height={280}>
        <BarChart data={safety} margin={{ top: 24, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" {...axis} />
          <YAxis domain={[0, 100]} unit=" %" {...axis} axisLine={false} width={52} />
          <Tooltip {...tooltip} formatter={(v) => [pctLabel(v), s.dashboard.metrics.safetyRecall]} />
          <ReferenceLine y={95} stroke={INK} strokeDasharray="4 4" label={{ value: s.dashboard.target(95), position: "insideTopRight", fill: INK, fontSize: 12 }} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
            {safety.map((d) => (
              <Cell key={d.approach} fill={APPROACH_COLORS[d.approach]} />
            ))}
            <LabelList dataKey="value" position="top" formatter={pctLabel} fill={INK} fontSize={12} />
          </Bar>
        </BarChart>
      </Frame>

      <Frame title={s.dashboard.charts.latency} name="latency" height={280}>
        <BarChart data={latency} margin={{ top: 24, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" {...axis} />
          <YAxis unit=" s" {...axis} axisLine={false} width={52} />
          <Tooltip
            {...tooltip}
            formatter={(v, key) => [typeof v === "number" ? `${v.toFixed(1)} s` : "", key === "median" ? "Median" : "p95"]}
          />
          <Bar dataKey="median" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
            {latency.map((d) => (
              <Cell key={d.approach} fill={APPROACH_COLORS[d.approach]} />
            ))}
            <LabelList dataKey="median" position="top" formatter={(v: unknown) => (typeof v === "number" ? `${v.toFixed(1)} s` : "")} fill={INK} fontSize={12} />
          </Bar>
        </BarChart>
      </Frame>

      <div className="lg:col-span-2">
        <Frame title={s.dashboard.charts.quality} name="quality" height={300}>
          <BarChart data={data.quality} barGap={2} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="metric" {...axis} />
            <YAxis domain={[0, 100]} unit=" %" {...axis} axisLine={false} width={52} />
            <Tooltip {...tooltip} formatter={(v, key) => [pctLabel(v), s.runs.short[key as RunApproach] ?? String(key)]} />
            <Legend {...legend} formatter={(key) => s.runs.short[key as RunApproach] ?? key} />
            {series
              .filter((a) => a !== "lens")
              .map((a) => (
                <Bar key={a} dataKey={a} fill={APPROACH_COLORS[a]} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
              ))}
          </BarChart>
        </Frame>
      </div>

      <div className="lg:col-span-2">
        <Frame title={s.dashboard.charts.byRestriction} name="safety-recall-by-restriction" height={Math.max(320, data.byRestriction.length * 44)}>
          <BarChart data={data.byRestriction} layout="vertical" barGap={2} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis type="number" domain={[0, 100]} unit=" %" {...axis} />
            <YAxis type="category" dataKey="restriction" {...axis} axisLine={false} width={150} />
            <Tooltip {...tooltip} formatter={(v, key) => [pctLabel(v), s.runs.short[key as RunApproach] ?? String(key)]} />
            <Legend {...legend} formatter={(key) => s.runs.short[key as RunApproach] ?? key} />
            <ReferenceLine x={95} stroke={INK} strokeDasharray="4 4" />
            {series.map((a) => (
              <Bar key={a} dataKey={a} fill={APPROACH_COLORS[a]} radius={[0, 4, 4, 0]} maxBarSize={10} isAnimationActive={false} />
            ))}
          </BarChart>
        </Frame>
      </div>
    </div>
  );
}
