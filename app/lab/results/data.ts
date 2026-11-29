import { breakdowns, computeMetrics, RUN_APPROACHES, type ItemRow, type Metrics, type PhotoRow, type RunApproach } from "@/lib/lab-metrics";
import { createClient } from "@/lib/supabase/server";
import { evaluateRun, loadRun } from "../runs/data";

export type RunOption = { id: number; approach: RunApproach; started_at: string; results: number; total: number; notes: string | null };

export type ApproachResult = {
  approach: RunApproach;
  runId: number;
  metrics: Metrics;
  breakdowns: ReturnType<typeof breakdowns>;
  items: ItemRow[];
  photos: PhotoRow[];
};

type Selection = Partial<Record<RunApproach, string | string[] | undefined>>;

// Default: the latest run of each approach that has results. ?A2=12 picks
// run 12 for A2, ?A2=none leaves A2 out.
export async function loadDashboard(selection: Selection) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("runs")
    .select("id, approach, started_at, notes, test_case_ids, run_results(count)")
    .order("started_at", { ascending: false });
  const options: RunOption[] = (data ?? []).map((r) => ({
    id: r.id,
    approach: r.approach as RunApproach,
    started_at: r.started_at,
    notes: r.notes,
    results: r.run_results[0]?.count ?? 0,
    total: r.test_case_ids.length,
  }));

  const chosen: { approach: RunApproach; runId: number }[] = [];
  for (const approach of RUN_APPROACHES) {
    const raw = selection[approach];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value === "none") continue;
    const own = options.filter((o) => o.approach === approach);
    const pick = own.find((o) => String(o.id) === value) ?? own.find((o) => o.results > 0);
    if (pick) chosen.push({ approach, runId: pick.id });
  }

  const results: ApproachResult[] = [];
  for (const { approach, runId } of chosen) {
    const run = await loadRun(runId, supabase);
    if (!run) continue;
    const { items, photos } = evaluateRun(run);
    results.push({ approach, runId, metrics: computeMetrics(items, photos, approach), breakdowns: breakdowns(items, photos, approach), items, photos });
  }
  return { options, results };
}
