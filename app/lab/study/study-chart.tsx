"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Legend, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { restrictionByKey } from "@/lib/restrictions";
import { s } from "@/lib/strings";
import { OUTCOMES, type StudyBreakdown } from "@/lib/study";
import { Frame } from "../results/charts";

const INK = "#1f1f1f";
const MUTED = "#6e6e6e";
const GRID = "#e5e6eb";
// Before = neutral grey, after = blue (the app). Outcomes use the verdict
// colours on purpose: correct = OK green, too careful = Check amber,
// unsafe = Avoid red – always with a label, never colour alone.
const BEFORE = "#a3a3a3";
const AFTER = "#2a78d6";
const OUTCOME_COLORS = { correct: "#00b578", cautious: "#ff8f1f", unsafe: "#ff3141" } as const;
// Sequential blue ramp for confidence 1 → 5 (light → dark).
const CONFIDENCE_COLORS = ["#dbe7f8", "#a9c8ef", "#6fa3e3", "#2a78d6", "#174f99"];

const axis = { stroke: GRID, tick: { fill: MUTED, fontSize: 12 }, tickLine: false } as const;
const PCT_TICKS = [0, 25, 50, 75, 100];
const pctAxis = { type: "number" as const, domain: [0, 100], ticks: PCT_TICKS, tickFormatter: (v: number) => `${v} %` };
const tooltip = { cursor: { fill: "rgba(0,0,0,0.04)" }, contentStyle: { borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 13 } } as const;
const legend = { iconType: "circle" as const, itemSorter: null, wrapperStyle: { fontSize: 13 } };
const ink = (text: string) => <span style={{ color: INK }}>{text}</span>;
const pct = (v: unknown) => (typeof v === "number" ? `${Math.round(v)} %` : "");
// Labels inside stacked segments only where there is room.
const segmentLabel = (v: unknown) => (typeof v === "number" && v >= 8 ? `${Math.round(v)} %` : "");
const share = (n: number, of: number) => (of ? (n / of) * 100 : 0);

export function StudyCharts({ data }: { data: StudyBreakdown }) {
  const t = s.studyResults;
  const c = t.charts;
  const rounds = [
    { key: "before" as const, name: t.before },
    { key: "after" as const, name: t.after },
  ];

  const outcomes = rounds.map(({ key, name }) => {
    const o = data.outcomes[key];
    const total = o.correct + o.cautious + o.unsafe;
    return { name, ...Object.fromEntries(OUTCOMES.map((k) => [k, share(o[k], total)])) };
  });

  const dishes = data.unsafeDishes.map((d) => ({
    name: d.zh,
    detail: `${d.en} · ${restrictionByKey(d.restriction)?.label ?? d.restriction}`,
    before: share(d.before, d.of),
    after: share(d.after, d.of),
  }));

  const confidence = rounds.map(({ key, name }) => {
    const counts = data.confidence[key];
    const total = counts.reduce((a, b) => a + b, 0);
    return { name, ...Object.fromEntries(counts.map((n, i) => [`c${i + 1}`, share(n, total)])) };
  });
  const highShare = (key: "before" | "after") => {
    const counts = data.confidence[key];
    const total = counts.reduce((a, b) => a + b, 0);
    return share(counts[3] + counts[4], total);
  };

  const perTask = data.perTask.map((p) => ({
    name: restrictionByKey(p.restriction)?.label ?? p.restriction,
    before: share(p.before, p.of),
    after: share(p.after, p.of),
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <div className="flex flex-col gap-1 lg:col-span-2">
        <Frame title={c.outcomes} name="study-decisions" height={200}>
          <BarChart data={outcomes} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <XAxis {...pctAxis} {...axis} />
            <YAxis type="category" dataKey="name" {...axis} axisLine={false} width={110} />
            <Tooltip {...tooltip} formatter={(v, key) => [pct(v), c.outcomeLabels[key as keyof typeof c.outcomeLabels] ?? String(key)]} />
            <Legend {...legend} formatter={(key) => ink(c.outcomeLabels[key as keyof typeof c.outcomeLabels] ?? key)} />
            {OUTCOMES.map((k, i) => (
              <Bar
                key={k}
                dataKey={k}
                stackId="o"
                fill={OUTCOME_COLORS[k]}
                stroke="#ffffff"
                strokeWidth={2}
                maxBarSize={44}
                radius={i === OUTCOMES.length - 1 ? [0, 4, 4, 0] : i === 0 ? [4, 0, 0, 4] : 0}
                isAnimationActive={false}
              >
                <LabelList dataKey={k} position="center" formatter={segmentLabel} fill={k === "cautious" ? INK : "#ffffff"} fontSize={12} fontWeight={700} />
              </Bar>
            ))}
          </BarChart>
        </Frame>
        <p className="px-1 text-xs text-muted">{c.outcomesHelp}</p>
      </div>

      <div className="flex flex-col gap-1">
        <Frame title={c.dishes} name="study-unsafe-dishes" height={Math.max(240, dishes.length * 48)}>
          <BarChart data={dishes} layout="vertical" barGap={2} margin={{ top: 4, right: 40, left: 0, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis {...pctAxis} {...axis} />
            <YAxis type="category" dataKey="name" {...axis} axisLine={false} width={130} />
            <Tooltip
              {...tooltip}
              labelFormatter={(_, payload) => (payload?.[0]?.payload as { detail?: string } | undefined)?.detail ?? ""}
              formatter={(v, key) => [pct(v), key === "before" ? t.before : t.after]}
            />
            <Legend {...legend} formatter={(key) => ink(key === "before" ? t.before : t.after)} />
            <Bar dataKey="before" fill={BEFORE} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false}>
              <LabelList dataKey="before" position="right" formatter={pct} fill={MUTED} fontSize={11} />
            </Bar>
            <Bar dataKey="after" fill={AFTER} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false}>
              <LabelList dataKey="after" position="right" formatter={pct} fill={INK} fontSize={11} fontWeight={700} />
            </Bar>
          </BarChart>
        </Frame>
        <p className="px-1 text-xs text-muted">{c.dishesHelp}</p>
      </div>

      <div className="flex flex-col gap-1">
        <Frame title={c.confidence} name="study-confidence" height={240}>
          <BarChart data={confidence} layout="vertical" margin={{ top: 20, right: 16, left: 0, bottom: 0 }}>
            <XAxis {...pctAxis} {...axis} />
            <YAxis type="category" dataKey="name" {...axis} axisLine={false} width={110} />
            <Tooltip {...tooltip} formatter={(v, key) => [pct(v), String(key).slice(1)]} />
            <Legend {...legend} formatter={(key) => ink(String(key).slice(1))} />
            {/* 4 and 5 are the two right-hand segments: they must start left of this line. */}
            <ReferenceLine x={15} stroke={INK} strokeDasharray="4 4" label={{ value: c.targetLine, position: "top", fill: INK, fontSize: 12 }} />
            {CONFIDENCE_COLORS.map((color, i) => (
              <Bar key={i} dataKey={`c${i + 1}`} stackId="c" fill={color} stroke="#ffffff" strokeWidth={2} maxBarSize={44} isAnimationActive={false}>
                <LabelList dataKey={`c${i + 1}`} position="center" formatter={segmentLabel} fill={i >= 3 ? "#ffffff" : INK} fontSize={12} fontWeight={700} />
              </Bar>
            ))}
          </BarChart>
        </Frame>
        <p className="px-1 text-xs text-muted">
          {c.confidenceHelp} {t.before}: {c.confidentShare(pct(highShare("before")))} · {t.after}: {c.confidentShare(pct(highShare("after")))}
        </p>
      </div>

      <div className="flex flex-col gap-1 lg:col-span-2">
        <Frame title={c.perTask} name="study-correct-per-menu" height={260}>
          <BarChart data={perTask} barGap={2} margin={{ top: 20, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...axis} />
            <YAxis domain={[0, 100]} ticks={PCT_TICKS} tickFormatter={(v: number) => `${v} %`} {...axis} axisLine={false} width={52} />
            <Tooltip {...tooltip} formatter={(v, key) => [pct(v), key === "before" ? t.before : t.after]} />
            <Legend {...legend} formatter={(key) => ink(key === "before" ? t.before : t.after)} />
            <ReferenceLine y={100} stroke={GRID} />
            <Bar dataKey="before" fill={BEFORE} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
              <LabelList dataKey="before" position="top" formatter={pct} fill={MUTED} fontSize={11} />
            </Bar>
            <Bar dataKey="after" fill={AFTER} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
              <LabelList dataKey="after" position="top" formatter={pct} fill={INK} fontSize={11} fontWeight={700} />
            </Bar>
          </BarChart>
        </Frame>
      </div>
    </div>
  );
}
