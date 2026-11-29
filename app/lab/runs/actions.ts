"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { runA1 } from "@/lib/approaches/a1";
import { runA2 } from "@/lib/approaches/a2";
import { runA3 } from "@/lib/approaches/a3";
import type { Json } from "@/lib/database.types";
import { RUN_APPROACHES, type RunApproach } from "@/lib/lab-metrics";
import { getCurrentProfile } from "@/lib/profile";
import type { Kind, ScanResult } from "@/lib/scan-schema";
import { createClient } from "@/lib/supabase/server";

async function teamClient() {
  const profile = await getCurrentProfile();
  if (profile.role !== "team") throw new Error("Team only");
  return await createClient();
}
type Db = Awaited<ReturnType<typeof teamClient>>;

// Everything that changes an approach's answer. A result is only reused for a
// run with exactly the same config (e.g. a new model or new knowledge-base
// dishes mean a fresh call).
async function configFor(approach: RunApproach, db: Db): Promise<Record<string, string | number>> {
  if (approach === "lens") return {};
  if (approach === "A1") {
    const { count } = await db.from("ingredient_terms").select("id", { count: "exact", head: true });
    return { ocr_min_confidence: Number(process.env.OCR_MIN_CONFIDENCE) || 0.7, terms: count ?? 0 };
  }
  const model = process.env.LLM_MODEL ?? "";
  if (approach === "A2") return { model };
  const [{ count }, { data: latest }] = await Promise.all([
    db.from("dishes").select("id", { count: "exact", head: true }),
    db.from("dishes").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return {
    model,
    a3_min_similarity: Number(process.env.A3_MIN_SIMILARITY) || 0.75,
    kb: `${count ?? 0} dishes, last change ${latest?.updated_at ?? "-"}`,
  };
}

// jsonb does not keep key order: compare with sorted keys.
function sameConfig(a: unknown, b: unknown) {
  const canon = (v: unknown) => JSON.stringify(Object.fromEntries(Object.entries((v ?? {}) as object).sort(([x], [y]) => x.localeCompare(y))));
  return canon(a) === canon(b);
}

const newRunSchema = z.object({
  approach: z.enum(RUN_APPROACHES),
  scope: z.enum(["checked", "all"]),
  use_cache: z.boolean(),
  notes: z.string().trim().max(1000),
});

// A run covers the photos of the test set (never the knowledge-base photos).
export async function createRun(input: unknown): Promise<{ error: "invalid" | "empty" | "generic" }> {
  const parsed = newRunSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { approach, scope, use_cache, notes } = parsed.data;
  const db = await teamClient();

  let query = db.from("test_cases").select("id").eq("split", "test").order("id");
  if (scope === "checked") query = query.eq("gt_status", "checked");
  const { data: cases } = await query;
  if (!cases || cases.length === 0) return { error: "empty" };

  const { data: run, error } = await db
    .from("runs")
    .insert({ approach, config: await configFor(approach, db), test_case_ids: cases.map((c) => c.id), use_cache, notes: notes || null })
    .select("id")
    .single();
  if (error) return { error: "generic" };
  revalidatePath("/lab/runs");
  redirect(`/lab/runs/${run.id}`);
}

export type CaseOutcome = "done" | "cached" | "failed" | "skipped";

// Runs one approach on one photo (the browser calls this photo by photo, so
// no request runs longer than one model call).
export async function runCase(runId: number, testCaseId: number): Promise<CaseOutcome> {
  const db = await teamClient();
  const { data: run } = await db.from("runs").select("*").eq("id", runId).single();
  if (!run || run.approach === "lens" || !run.test_case_ids.includes(testCaseId)) return "skipped";
  const { data: existing } = await db.from("run_results").select("id").eq("run_id", runId).eq("test_case_id", testCaseId).maybeSingle();
  if (existing) return "skipped";

  // Same photo, same approach, same config: reuse the earlier answer.
  if (run.use_cache) {
    const { data: earlier } = await db.from("runs").select("id, config").eq("approach", run.approach).neq("id", runId);
    const ids = (earlier ?? []).filter((r) => sameConfig(r.config, run.config)).map((r) => r.id);
    if (ids.length > 0) {
      const { data: hit } = await db
        .from("run_results")
        .select("id, output, latency_ms, cost_usd, cached_from")
        .in("run_id", ids)
        .eq("test_case_id", testCaseId)
        .is("error", null)
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (hit) {
        const { error } = await db.from("run_results").insert({
          run_id: runId,
          test_case_id: testCaseId,
          output: hit.output,
          latency_ms: hit.latency_ms,
          cost_usd: hit.cost_usd,
          cached_from: hit.cached_from ?? hit.id,
        });
        return error ? "skipped" : "cached";
      }
    }
  }

  const { data: tc } = await db.from("test_cases").select("photo_path, kind").eq("id", testCaseId).single();
  if (!tc) return "skipped";
  let output: ScanResult | null = null;
  let message: string | null = null;
  try {
    const { data: photo, error } = await db.storage.from("lab-photos").download(tc.photo_path);
    if (error || !photo) throw new Error(`photo: ${error?.message ?? "missing"}`);
    const kind = tc.kind as Kind;
    if (run.approach === "A1") output = await runA1([photo], kind);
    else {
      const encoded = [{ base64: Buffer.from(await photo.arrayBuffer()).toString("base64"), mediaType: "image/jpeg" }];
      output = run.approach === "A2" ? await runA2(encoded, kind) : await runA3(encoded, kind);
    }
  } catch (error) {
    message = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    console.error("lab run failed", runId, testCaseId, message);
  }

  const { error } = await db.from("run_results").insert({
    run_id: runId,
    test_case_id: testCaseId,
    output: output as unknown as Json,
    latency_ms: output?.latency_ms ?? null,
    cost_usd: output?.cost_usd ?? null,
    error: message,
  });
  if (error) return "skipped";
  return message ? "failed" : "done";
}

// A failed photo can be tried again: its result is removed first.
export async function retryCase(runId: number, testCaseId: number): Promise<CaseOutcome> {
  const db = await teamClient();
  await db.from("run_results").delete().eq("run_id", runId).eq("test_case_id", testCaseId).not("error", "is", null);
  return runCase(runId, testCaseId);
}

export async function finishRun(runId: number) {
  const db = await teamClient();
  await db.from("runs").update({ finished_at: new Date().toISOString() }).eq("id", runId).is("finished_at", null);
  revalidatePath("/lab/runs");
  revalidatePath(`/lab/runs/${runId}`);
}

export async function deleteRun(runId: number) {
  const db = await teamClient();
  await db.from("runs").delete().eq("id", runId);
  revalidatePath("/lab/runs");
  redirect("/lab/runs");
}

// ---------------------------------------------------------------- review

const matchSchema = z.object({
  predicted_index: z.number().int().min(0).nullable().optional(),
  manual: z.boolean().optional(),
  name_correct: z.boolean().nullable().optional(),
  lens_noticed: z.boolean().nullable().optional(),
});

// One correction for one ground-truth item in one result (upsert).
export async function saveMatch(runResultId: number, gtItemId: number, patch: unknown): Promise<{ ok: boolean }> {
  const parsed = matchSchema.safeParse(patch);
  if (!parsed.success) return { ok: false };
  const db = await teamClient();
  const { data: profile } = await db.auth.getUser();
  const { error } = await db
    .from("item_matches")
    .upsert(
      { run_result_id: runResultId, gt_item_id: gtItemId, ...parsed.data, updated_by: profile.user?.id, updated_at: new Date().toISOString() },
      { onConflict: "run_result_id,gt_item_id" },
    );
  return { ok: !error };
}

// Google Lens: the result row of a photo is created when the first answer is saved.
export async function saveLens(runId: number, testCaseId: number, gtItemId: number, noticed: boolean | null): Promise<{ ok: boolean }> {
  const db = await teamClient();
  const { data: run } = await db.from("runs").select("approach, test_case_ids").eq("id", runId).single();
  if (!run || run.approach !== "lens" || !run.test_case_ids.includes(testCaseId)) return { ok: false };
  let { data: result } = await db.from("run_results").select("id").eq("run_id", runId).eq("test_case_id", testCaseId).maybeSingle();
  if (!result) {
    const inserted = await db.from("run_results").insert({ run_id: runId, test_case_id: testCaseId }).select("id").single();
    result = inserted.data ?? (await db.from("run_results").select("id").eq("run_id", runId).eq("test_case_id", testCaseId).maybeSingle()).data;
  }
  if (!result) return { ok: false };
  return saveMatch(result.id, gtItemId, { lens_noticed: noticed });
}
