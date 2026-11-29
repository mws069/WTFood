import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { evaluate, type RunApproach } from "@/lib/lab-metrics";
import { createClient } from "@/lib/supabase/server";
import { s } from "@/lib/strings";
import { signedUrls } from "../../../tests/data";
import { ApproachPill } from "../../approach-pill";
import { loadRun } from "../../data";
import { ReviewList } from "./review-list";

export default async function ReviewPage({ params }: PageProps<"/lab/runs/[id]/[caseId]">) {
  const p = await params;
  const runId = Number(p.id);
  const caseId = Number(p.caseId);
  if (!Number.isInteger(runId) || !Number.isInteger(caseId)) notFound();
  const data = await loadRun(runId);
  const c = data?.cases.find((x) => x.id === caseId);
  if (!data || !c) notFound();
  const { run } = data;
  const result = data.results.find((r) => r.test_case_id === caseId) ?? null;
  const { items } = evaluate([c], result ? [result] : [], data.matches, run.approach);

  const supabase = await createClient();
  const [urls, { data: others }] = await Promise.all([
    signedUrls([c.photo_path]),
    supabase.from("run_results").select("run_id, runs(approach)").eq("test_case_id", caseId).neq("run_id", runId).order("run_id", { ascending: false }).limit(12),
  ]);
  const url = urls.get(c.photo_path);

  const at = data.cases.findIndex((x) => x.id === caseId);
  const prev = data.cases[at - 1];
  const next = data.cases[at + 1];
  const predicted = result?.output?.items ?? [];
  const used = new Set(items.map((i) => i.predicted_index).filter((i) => i !== null));

  const nav = (target: typeof prev, label: string, Icon: typeof ChevronLeft) =>
    target ? (
      <Link href={`/lab/runs/${runId}/${target.id}`} className="btn-secondary inline-flex items-center gap-1 px-4" aria-label={label}>
        <Icon size={18} /> #{target.id}
      </Link>
    ) : (
      <span />
    );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/lab/runs/${runId}`} className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-muted">
          <ArrowLeft size={18} /> {s.review.backToRun} #{runId}
        </Link>
        <div className="flex gap-2">
          {nav(prev, s.review.prev, ChevronLeft)}
          {nav(next, s.review.next, ChevronRight)}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <ApproachPill approach={run.approach} /> {s.review.title(caseId)}
          </h1>
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-white ring-1 ring-line" aria-label={s.tests.openPhoto}>
              {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL */}
              <img src={url} alt="" className="max-h-[70vh] w-full object-contain" />
            </a>
          )}
          {others && others.length > 0 && (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">{s.review.otherRuns}:</span>
              {others.map((o) => (
                <Link key={o.run_id} href={`/lab/runs/${o.run_id}/${caseId}`} className="inline-flex items-center gap-1 font-semibold text-brand">
                  {o.runs && <ApproachPill approach={o.runs.approach as RunApproach} />} #{o.run_id}
                </Link>
              ))}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {run.approach === "lens" ? (
            <p className="text-sm text-muted">{s.runs.lensHelp}</p>
          ) : (
            <p className="text-sm text-muted">{s.review.help}</p>
          )}
          {!c.checked && <p className="text-sm font-semibold text-check-ink">{s.runs.uncheckedNote}</p>}
          {run.approach !== "lens" && !result && <p className="card text-muted">{s.review.pending}</p>}
          {result?.error && (
            <p className="card text-sm text-avoid-ink">
              {s.review.error} {result.error}
            </p>
          )}
          <ReviewList
            runId={runId}
            caseId={caseId}
            approach={run.approach}
            resultId={result?.id ?? null}
            rows={items}
            predicted={predicted.map((p, i) => ({ index: i, text: p.original_text, name_en: p.name_en }))}
          />
          {run.approach !== "lens" && predicted.some((_, i) => !used.has(i)) && (
            <section className="card flex flex-col gap-2">
              <h2 className="font-bold">{s.review.extra}</h2>
              <ul className="flex flex-col gap-1 text-sm">
                {predicted.map((p, i) =>
                  used.has(i) ? null : (
                    <li key={i}>
                      <span className="text-muted">{i + 1}.</span> {p.original_text} · <span className="text-muted">{p.name_en}</span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
