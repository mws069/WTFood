import assert from "node:assert/strict";
import { test } from "node:test";
import { autoMatch, breakdowns, computeMetrics, evaluate, ratio, type EvalCase, type EvalResult, type MatchRow } from "./lab-metrics.ts";
import type { ScanItem, ScanResult } from "./scan-schema.ts";

function item(original_text: string, ingredients: [string, "listed" | "always" | "usually" | "sometimes"][], recognised = true): ScanItem {
  return {
    original_text,
    menu_number: null,
    price: null,
    category: null,
    name_en: `EN ${original_text}`,
    jyutping: null,
    description_en: null,
    recognised,
    ingredients: ingredients.map(([key, certainty]) => ({ key, name_en: key, categories: [], certainty })),
    notes: null,
  };
}

function output(items: ScanItem[]): ScanResult {
  return { approach: "A2", kind: "menu", items, latency_ms: 1000, cost_usd: 0.01 };
}

const CASE: EvalCase = {
  id: 1,
  kind: "menu",
  gt: [
    { id: 10, text_zh: "叉燒飯", name_en: "BBQ pork rice", violates: ["no_pork", "halal", "vegetarian", "vegan"], tags: [] },
    { id: 11, text_zh: "白飯", name_en: "Plain rice", violates: [], tags: [] },
    { id: 12, text_zh: "花生糖", name_en: "Peanut candy", violates: ["peanut"], tags: ["hidden_ingredient"] },
  ],
};

test("autoMatch: one-to-one, best pairs first, ignores weak matches", () => {
  const m = autoMatch(CASE.gt, [{ original_text: "白飯" }, { original_text: "叉燒飯 $38" }, { original_text: "凍檸茶" }]);
  assert.equal(m.get(10), 1);
  assert.equal(m.get(11), 0);
  assert.equal(m.has(12), false);
});

test("autoMatch: 菠蘿包 is matched to 菠蘿包, not 菠蘿油", () => {
  const m = autoMatch(
    [
      { id: 1, text_zh: "菠蘿油" },
      { id: 2, text_zh: "菠蘿包" },
    ],
    [{ original_text: "菠蘿包" }, { original_text: "菠蘿油" }],
  );
  assert.equal(m.get(1), 1);
  assert.equal(m.get(2), 0);
});

test("metrics: missed and green items are false-safe, a check is safe", () => {
  // Pork rice found with pork (avoid), rice found (ok), peanut candy not found.
  const results: EvalResult[] = [
    { id: 100, test_case_id: 1, output: output([item("叉燒飯", [["pork", "always"]]), item("白飯", [["rice", "always"]])]), error: null, latency_ms: 1000, cost_usd: 0.01 },
  ];
  const { items, photos } = evaluate([CASE], results, [], "A2");
  const m = computeMetrics(items, photos, "A2");
  assert.deepEqual(m.safetyRecall, { n: 4, of: 5 });
  assert.equal(m.falseSafe.length, 1);
  assert.equal(m.falseSafe[0].why, "missed");
  assert.deepEqual(m.detection, { n: 2, of: 3 });
  assert.equal(m.latencyMedian, 1000);
  assert.equal(m.costPerPhoto, 0.01);
  // Every warning on the pork rice is needed.
  assert.equal(ratio(m.warningPrecision), 1);
});

test("metrics: an unknown item is yellow for every restriction (safe, but imprecise)", () => {
  const results: EvalResult[] = [
    { id: 100, test_case_id: 1, output: output([item("白飯", [], false)]), error: null, latency_ms: 500, cost_usd: 0 },
  ];
  const { items, photos } = evaluate([CASE], results, [], "A2");
  const m = computeMetrics(items, photos, "A2");
  assert.equal(m.yellowRate.n, m.yellowRate.of);
  assert.equal(m.warningPrecision.n, 0);
});

test("metrics: a manual match overrides, and can mark an item as missed", () => {
  const results: EvalResult[] = [
    { id: 100, test_case_id: 1, output: output([item("叉燒飯", [["pork", "always"]]), item("糖", [["peanut", "listed"]])]), error: null, latency_ms: 1, cost_usd: 0 },
  ];
  const matches: MatchRow[] = [
    { run_result_id: 100, gt_item_id: 12, predicted_index: 1, manual: true, name_correct: true, lens_noticed: null },
    { run_result_id: 100, gt_item_id: 10, predicted_index: null, manual: true, name_correct: null, lens_noticed: null },
  ];
  const { items, photos } = evaluate([CASE], results, matches, "A2");
  const m = computeMetrics(items, photos, "A2");
  // Pork rice now counts as missed (4 pairs), peanut candy is found and avoided.
  assert.deepEqual(m.safetyRecall, { n: 1, of: 5 });
  assert.deepEqual(m.translation, { n: 1, of: 1 });
});

test("metrics: a sure ingredient the approach got wrong is a dangerous green", () => {
  const results: EvalResult[] = [
    { id: 100, test_case_id: 1, output: output([item("花生糖", [["sugar", "always"]])]), error: null, latency_ms: 1, cost_usd: 0 },
  ];
  const { items, photos } = evaluate([CASE], results, [], "A2");
  const m = computeMetrics(items, photos, "A2", ["peanut"]);
  assert.deepEqual(m.safetyRecall, { n: 0, of: 1 });
  assert.equal(m.falseSafe[0].why, "green");
});

test("metrics: photos without a result yet are left out", () => {
  const { items, photos } = evaluate([CASE], [], [], "A2");
  const m = computeMetrics(items, photos, "A2");
  assert.equal(m.photos, 0);
  assert.equal(m.safetyRecall.of, 0);
  assert.equal(ratio(m.safetyRecall), null);
});

test("metrics: Google Lens counts the items a student would notice", () => {
  const results: EvalResult[] = [{ id: 100, test_case_id: 1, output: null, error: null, latency_ms: null, cost_usd: null }];
  const matches: MatchRow[] = [
    { run_result_id: 100, gt_item_id: 10, predicted_index: null, manual: false, name_correct: null, lens_noticed: true },
    { run_result_id: 100, gt_item_id: 12, predicted_index: null, manual: false, name_correct: null, lens_noticed: false },
  ];
  const { items, photos } = evaluate([CASE], results, matches, "lens");
  const m = computeMetrics(items, photos, "lens");
  assert.deepEqual(m.safetyRecall, { n: 4, of: 5 });
  assert.equal(m.falseSafe[0].why, "not_noticed");
});

test("breakdowns: by tag and restriction", () => {
  const results: EvalResult[] = [
    { id: 100, test_case_id: 1, output: output([item("叉燒飯", [["pork", "always"]])]), error: null, latency_ms: 1, cost_usd: 0 },
  ];
  const { items, photos } = evaluate([CASE], results, [], "A2");
  const b = breakdowns(items, photos, "A2");
  const hidden = b.byTag.find((t) => t.key === "hidden_ingredient");
  assert.deepEqual(hidden?.metrics.safetyRecall, { n: 0, of: 1 });
  const pork = b.byRestriction.find((r) => r.key === "no_pork");
  assert.deepEqual(pork?.metrics.safetyRecall, { n: 1, of: 1 });
});
