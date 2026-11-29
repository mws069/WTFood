import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { evaluate, type EvalCase, type EvalResult, type MatchRow, type RunApproach } from "@/lib/lab-metrics";
import type { Kind, ScanResult } from "@/lib/scan-schema";
import { createClient } from "@/lib/supabase/server";

type Client = SupabaseClient<Database>;

// Supabase returns at most 1,000 rows per request: read in pages.
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

// In chunks, so long id lists stay within the URL length.
async function inChunks<T>(ids: number[], read: (chunk: number[]) => Promise<T[]>) {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 200) out.push(...(await read(ids.slice(i, i + 200))));
  return out;
}

export type RunCase = EvalCase & { photo_path: string; checked: boolean; venue: string | null };

export type RunData = {
  run: Database["public"]["Tables"]["runs"]["Row"] & { approach: RunApproach };
  cases: RunCase[];
  results: (EvalResult & { cached_from: number | null })[];
  matches: MatchRow[];
};

export async function loadRun(runId: number, supabase?: Client): Promise<RunData | null> {
  const db = supabase ?? (await createClient());
  const { data: run } = await db.from("runs").select("*").eq("id", runId).maybeSingle();
  if (!run) return null;
  const ids = run.test_case_ids;

  const [caseRows, gtRows, resultRows] = await Promise.all([
    inChunks(ids, async (chunk) => {
      const { data, error } = await db.from("test_cases").select("id, kind, photo_path, gt_status, venue").in("id", chunk);
      if (error) throw new Error(error.message);
      return data;
    }),
    inChunks(ids, (chunk) =>
      all((from, to) =>
        db
          .from("gt_items")
          .select("id, test_case_id, text_zh, name_en, violates, tags")
          .in("test_case_id", chunk)
          .order("test_case_id")
          .order("position")
          .order("id")
          .range(from, to),
      ),
    ),
    all((from, to) =>
      db.from("run_results").select("id, test_case_id, output, error, latency_ms, cost_usd, cached_from").eq("run_id", runId).order("id").range(from, to),
    ),
  ]);
  const matchRows = await inChunks(
    resultRows.map((r) => r.id),
    (chunk) =>
      all((from, to) =>
        db
          .from("item_matches")
          .select("run_result_id, gt_item_id, predicted_index, manual, name_correct, lens_noticed")
          .in("run_result_id", chunk)
          .order("id")
          .range(from, to),
      ),
  );

  const order = new Map(ids.map((id, i) => [id, i]));
  const cases: RunCase[] = caseRows
    .map((c) => ({
      id: c.id,
      kind: c.kind as Kind,
      photo_path: c.photo_path,
      checked: c.gt_status === "checked",
      venue: c.venue,
      gt: gtRows
        .filter((g) => g.test_case_id === c.id)
        .map((g) => ({ id: g.id, text_zh: g.text_zh, name_en: g.name_en ?? "", violates: g.violates, tags: g.tags })),
    }))
    .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return {
    run: run as RunData["run"],
    cases,
    results: resultRows.map((r) => ({
      id: r.id,
      test_case_id: r.test_case_id,
      output: r.output as unknown as ScanResult | null,
      error: r.error,
      latency_ms: r.latency_ms,
      cost_usd: r.cost_usd === null ? null : Number(r.cost_usd),
      cached_from: r.cached_from,
    })),
    matches: matchRows,
  };
}

// The evaluation only uses checked photos: their answers have been reviewed.
export function evaluateRun(data: RunData) {
  return evaluate(
    data.cases.filter((c) => c.checked),
    data.results,
    data.matches,
    data.run.approach,
  );
}
