import type { NextRequest } from "next/server";
import { ratio, type Metrics } from "@/lib/lab-metrics";
import { getCurrentProfile } from "@/lib/profile";
import { RESTRICTIONS } from "@/lib/restrictions";
import { loadDashboard } from "../data";

// RFC 4180: quote every field, double the quotes inside.
function csv(rows: (string | number | boolean | null)[][]) {
  return rows.map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n") + "\r\n";
}

const round = (v: number | null, digits = 4) => (v === null ? null : Math.round(v * 10 ** digits) / 10 ** digits);

function metricCells(m: Metrics) {
  return [
    m.photos,
    m.gtItems,
    m.safetyRecall.of,
    round(ratio(m.safetyRecall)),
    m.falseSafe.length,
    round(ratio(m.warningPrecision)),
    round(ratio(m.yellowRate)),
    round(ratio(m.detection)),
    m.translation.of,
    round(ratio(m.translation)),
    m.latencyMedian,
    m.latencyP95,
    round(m.costPerPhoto, 5),
    m.errors,
  ];
}

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (profile.role !== "team") return new Response("Not found", { status: 404 });

  const params = request.nextUrl.searchParams;
  const type = params.get("type") === "items" ? "items" : "metrics";
  const { results } = await loadDashboard(Object.fromEntries(params.entries()));

  let body: string;
  if (type === "metrics") {
    const rows: (string | number | boolean | null)[][] = [
      [
        "approach", "run_id", "breakdown", "group", "photos", "gt_items", "unsafe_pairs", "safety_recall", "false_safe",
        "warning_precision", "check_rate", "detection_rate", "names_rated", "translation_accuracy",
        "latency_median_ms", "latency_p95_ms", "cost_per_photo_usd", "failed_photos",
      ],
    ];
    for (const r of results) {
      rows.push([r.approach, r.runId, "overall", "all", ...metricCells(r.metrics)]);
      for (const g of r.breakdowns.byKind) rows.push([r.approach, r.runId, "kind", g.key, ...metricCells(g.metrics)]);
      for (const g of r.breakdowns.byRestriction) rows.push([r.approach, r.runId, "restriction", g.key, ...metricCells(g.metrics)]);
      for (const g of r.breakdowns.byTag) rows.push([r.approach, r.runId, "tag", g.key, ...metricCells(g.metrics)]);
    }
    body = csv(rows);
  } else {
    const keys = RESTRICTIONS.map((r) => r.key);
    const rows: (string | number | boolean | null)[][] = [
      [
        "approach", "run_id", "test_case_id", "kind", "gt_item_id", "text_zh", "gt_name_en", "tags", "not_suitable_for",
        "found", "predicted_text", "predicted_name_en", "match_set_by_hand", "name_correct", "lens_noticed",
        ...keys.map((k) => `verdict_${k}`),
      ],
    ];
    for (const r of results) {
      for (const i of r.items) {
        rows.push([
          r.approach, r.runId, i.test_case_id, i.kind, i.gt_item_id, i.text_zh, i.gt_name_en, i.tags.join(";"), i.violates.join(";"),
          i.verdicts !== null, i.predicted_text, i.predicted_name_en, i.manual, i.name_correct, i.lens_noticed,
          ...keys.map((k) => i.verdicts?.[k] ?? null),
        ]);
      }
    }
    body = csv(rows);
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wtfood-${type}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
