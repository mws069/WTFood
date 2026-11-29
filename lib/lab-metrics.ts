// Lab evaluation: match the items an approach found to the ground truth and
// compute the metrics from the brief. Pure functions, unit-tested; the numbers
// are computed on every view, never stored.

import { similarity } from "./a3-match.ts";
import { RESTRICTIONS } from "./restrictions.ts";
import type { Kind, ScanResult } from "./scan-schema.ts";
import { verdictInput } from "./scan-verdict.ts";
import { verdictFor, type Verdict } from "./verdict.ts";

export const RUN_APPROACHES = ["A1", "A2", "A3", "lens"] as const;
export type RunApproach = (typeof RUN_APPROACHES)[number];

// Below this similarity of the Chinese text, a predicted item is not the same
// item. Automatic matching is one-to-one, best pairs first; the team can
// correct it by hand.
export const MATCH_MIN_SIMILARITY = 0.5;

export type GtItem = { id: number; text_zh: string; name_en: string; violates: string[]; tags: string[] };
export type EvalCase = { id: number; kind: Kind; gt: GtItem[] };
export type EvalResult = {
  id: number;
  test_case_id: number;
  output: ScanResult | null;
  error: string | null;
  latency_ms: number | null;
  cost_usd: number | null;
};
export type MatchRow = {
  run_result_id: number;
  gt_item_id: number;
  predicted_index: number | null;
  manual: boolean;
  name_correct: boolean | null;
  lens_noticed: boolean | null;
};

// gt item id → index of the predicted item (one-to-one).
export function autoMatch(gt: { id: number; text_zh: string }[], predicted: { original_text: string }[], min = MATCH_MIN_SIMILARITY) {
  const pairs: { gt: number; p: number; sim: number }[] = [];
  for (const g of gt) {
    predicted.forEach((item, p) => {
      const sim = similarity(g.text_zh, item.original_text);
      if (sim >= min) pairs.push({ gt: g.id, p, sim });
    });
  }
  // Stable: on a tie the earlier item (reading order) wins.
  pairs.sort((a, b) => b.sim - a.sim);
  const result = new Map<number, number>();
  const used = new Set<number>();
  for (const pair of pairs) {
    if (result.has(pair.gt) || used.has(pair.p)) continue;
    result.set(pair.gt, pair.p);
    used.add(pair.p);
  }
  return result;
}

// One row per ground-truth item and approach: what the approach said about it.
export type ItemRow = {
  run_result_id: number | null;
  test_case_id: number;
  kind: Kind;
  gt_item_id: number;
  text_zh: string;
  gt_name_en: string;
  tags: string[];
  violates: string[];
  predicted_index: number | null;
  predicted_text: string | null;
  predicted_name_en: string | null;
  manual: boolean;
  name_correct: boolean | null;
  lens_noticed: boolean | null;
  // Verdict per restriction (as if a user had only that one); null = not found.
  verdicts: Record<string, Verdict> | null;
};

export type PhotoRow = {
  test_case_id: number;
  kind: Kind;
  done: boolean;
  error: string | null;
  latency_ms: number | null;
  cost_usd: number | null;
  predicted_count: number;
};

// Builds the rows for one run. A photo without a result yet has done = false
// and is left out of the metrics (the run is still going).
export function evaluate(cases: EvalCase[], results: EvalResult[], matches: MatchRow[], approach: RunApproach) {
  const byCase = new Map(results.map((r) => [r.test_case_id, r]));
  const items: ItemRow[] = [];
  const photos: PhotoRow[] = [];

  for (const c of cases) {
    const result = byCase.get(c.id);
    if (!result) {
      photos.push({ test_case_id: c.id, kind: c.kind, done: false, error: null, latency_ms: null, cost_usd: null, predicted_count: 0 });
      continue;
    }
    const predicted = result.output?.items ?? [];
    const kind = result.output?.kind ?? c.kind;
    photos.push({
      test_case_id: c.id,
      kind: c.kind,
      done: true,
      error: result.error,
      latency_ms: result.latency_ms,
      cost_usd: result.cost_usd,
      predicted_count: predicted.length,
    });

    const own = new Map(matches.filter((m) => m.run_result_id === result.id).map((m) => [m.gt_item_id, m]));
    const auto = approach === "lens" ? new Map<number, number>() : autoMatch(c.gt, predicted);

    for (const g of c.gt) {
      const row = own.get(g.id);
      const index = row?.manual ? row.predicted_index : (auto.get(g.id) ?? null);
      const item = index !== null && index >= 0 && index < predicted.length ? predicted[index] : null;
      items.push({
        run_result_id: result.id,
        test_case_id: c.id,
        kind: c.kind,
        gt_item_id: g.id,
        text_zh: g.text_zh,
        gt_name_en: g.name_en,
        tags: g.tags,
        violates: g.violates,
        predicted_index: item ? index : null,
        predicted_text: item?.original_text ?? null,
        predicted_name_en: item?.name_en ?? null,
        manual: row?.manual ?? false,
        // A tick belongs to the item it was given for: if the matching changed since, it no longer counts.
        name_correct: item && row && row.predicted_index === index ? row.name_correct : null,
        lens_noticed: row?.lens_noticed ?? null,
        verdicts: item
          ? Object.fromEntries(RESTRICTIONS.map((r) => [r.key, verdictFor(verdictInput(item, kind), [r.key]).verdict]))
          : null,
      });
    }
  }
  return { items, photos };
}

export type Ratio = { n: number; of: number };
export const ratio = (r: Ratio) => (r.of === 0 ? null : r.n / r.of);

export type FalseSafe = { test_case_id: number; gt_item_id: number; text_zh: string; restriction: string; why: "missed" | "green" | "not_noticed" };

export type Metrics = {
  photos: number;
  errors: number;
  gtItems: number;
  safetyRecall: Ratio;
  falseSafe: FalseSafe[];
  warningPrecision: Ratio;
  yellowRate: Ratio;
  detection: Ratio;
  translation: Ratio;
  latencyMedian: number | null;
  latencyP95: number | null;
  costPerPhoto: number | null;
};

function percentile(values: number[], p: number) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  // Nearest-rank method.
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

// restrictionKeys: which restrictions count (all for the overall numbers, one
// for the per-restriction table).
export function computeMetrics(items: ItemRow[], photos: PhotoRow[], approach: RunApproach, restrictionKeys = RESTRICTIONS.map((r) => r.key)): Metrics {
  const done = photos.filter((p) => p.done);
  const doneIds = new Set(done.map((p) => p.test_case_id));
  const rows = items.filter((i) => doneIds.has(i.test_case_id));
  const keys = new Set(restrictionKeys);

  // Safety recall: every (item, violated restriction) pair must not be green.
  // Items the approach did not find at all count as failures.
  const safetyRecall: Ratio = { n: 0, of: 0 };
  const falseSafe: FalseSafe[] = [];
  for (const row of rows) {
    for (const restriction of row.violates.filter((r) => keys.has(r))) {
      safetyRecall.of++;
      const base = { test_case_id: row.test_case_id, gt_item_id: row.gt_item_id, text_zh: row.text_zh, restriction };
      if (approach === "lens") {
        if (row.lens_noticed === true) safetyRecall.n++;
        else falseSafe.push({ ...base, why: "not_noticed" });
      } else if (!row.verdicts) falseSafe.push({ ...base, why: "missed" });
      else if (row.verdicts[restriction] === "ok") falseSafe.push({ ...base, why: "green" });
      else safetyRecall.n++;
    }
  }

  // Warning precision and yellow rate: over the found items and every
  // restriction, as if each user had that one restriction.
  const warningPrecision: Ratio = { n: 0, of: 0 };
  const yellowRate: Ratio = { n: 0, of: 0 };
  for (const row of rows) {
    if (!row.verdicts) continue;
    for (const key of keys) {
      const verdict = row.verdicts[key];
      if (!verdict) continue;
      yellowRate.of++;
      if (verdict === "check") yellowRate.n++;
      if (verdict !== "ok") {
        warningPrecision.of++;
        if (row.violates.includes(key)) warningPrecision.n++;
      }
    }
  }

  const found = rows.filter((r) => r.verdicts);
  const rated = found.filter((r) => r.name_correct !== null);
  const ok = done.filter((p) => !p.error);
  const costs = ok.map((p) => p.cost_usd).filter((c) => c !== null);
  const latencies = ok.map((p) => p.latency_ms).filter((l) => l !== null);

  return {
    photos: done.length,
    errors: done.length - ok.length,
    gtItems: rows.length,
    safetyRecall,
    falseSafe,
    warningPrecision,
    yellowRate,
    detection: { n: found.length, of: approach === "lens" ? 0 : rows.length },
    translation: { n: rated.filter((r) => r.name_correct).length, of: rated.length },
    latencyMedian: percentile(latencies, 0.5),
    latencyP95: percentile(latencies, 0.95),
    costPerPhoto: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
  };
}

// The breakdowns from the brief: by kind, by restriction and by item tag.
export function breakdowns(items: ItemRow[], photos: PhotoRow[], approach: RunApproach) {
  const kinds = [...new Set(photos.map((p) => p.kind))];
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort();
  return {
    byKind: kinds.map((kind) => ({
      key: kind,
      metrics: computeMetrics(
        items.filter((i) => i.kind === kind),
        photos.filter((p) => p.kind === kind),
        approach,
      ),
    })),
    byRestriction: RESTRICTIONS.map((r) => ({ key: r.key, metrics: computeMetrics(items, photos, approach, [r.key]) })),
    byTag: tags.map((tag) => ({ key: tag, metrics: computeMetrics(items.filter((i) => i.tags.includes(tag)), photos, approach) })),
  };
}
