import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { computeMetrics } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";
import { shortDate, signedUrls, teamNames } from "../../tests/data";
import { ApproachPill } from "../approach-pill";
import { evaluateRun, loadRun } from "../data";
import { secs, usd } from "../format";
import { MetricCards } from "../metric-cards";
import { DeleteRun } from "./delete-run";
import { RunRunner } from "./run-runner";

// Each photo is one model call from this page (a long menu can take minutes).
export const maxDuration = 300;

type CaseStatus = keyof typeof s.runs.caseStatus;
const STATUS_CLASS: Record<CaseStatus, string> = {
  pending: "text-muted",
  done: "text-ok-ink",
  cached: "text-brand",
  failed: "text-avoid-ink",
  unchecked: "text-check-ink",
};

export default async function RunPage({ params }: PageProps<"/lab/runs/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const data = await loadRun(id);
  if (!data) notFound();
  const { run, cases, results } = data;
  const lens = run.approach === "lens";

  const { items, photos } = evaluateRun(data);
  const metrics = computeMetrics(items, photos, run.approach);
  const [names, urls] = await Promise.all([teamNames(), signedUrls(cases.map((c) => c.photo_path))]);

  const resultBy = new Map(results.map((r) => [r.test_case_id, r]));
  const falseSafeBy = new Map<number, number>();
  for (const f of metrics.falseSafe) falseSafeBy.set(f.test_case_id, (falseSafeBy.get(f.test_case_id) ?? 0) + 1);
  const foundBy = new Map<number, number>();
  for (const row of items) if (row.verdicts) foundBy.set(row.test_case_id, (foundBy.get(row.test_case_id) ?? 0) + 1);

  const statusOf = (caseId: number): CaseStatus => {
    const r = resultBy.get(caseId);
    if (!r) return "pending";
    if (r.error) return "failed";
    return r.cached_from ? "cached" : "done";
  };
  const pending = cases.filter((c) => !resultBy.has(c.id)).map((c) => c.id);
  const failed = results.filter((r) => r.error).map((r) => r.test_case_id);
  const config = Object.entries((run.config ?? {}) as Record<string, unknown>);
  const unchecked = cases.some((c) => !c.checked);

  return (
    <>
      <Link href="/lab/runs" className="inline-flex min-h-10 items-center gap-1 self-start text-sm font-medium text-muted">
        <ArrowLeft size={18} /> {s.runs.title}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold tracking-tight">
            <ApproachPill approach={run.approach} /> {s.runs.approaches[run.approach]} · #{run.id}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {s.runs.startedBy(names.get(run.started_by ?? "") ?? s.tests.unknownPerson, shortDate(run.started_at))} ·{" "}
            {s.runs.progress(results.length, cases.length)}
            {run.finished_at && ` · ${s.runs.finished}`}
          </p>
          {run.notes && <p className="mt-1 text-sm">{run.notes}</p>}
          {config.length > 0 && (
            <p className="mt-1 text-xs text-muted">
              {s.runs.config}: {config.map(([k, v]) => `${k} = ${String(v)}`).join(" · ")}
            </p>
          )}
        </div>
        <DeleteRun runId={run.id} />
      </div>

      {lens ? (
        <p className="card text-sm">{s.runs.lensHelp}</p>
      ) : (
        <RunRunner runId={run.id} pending={pending} failed={failed} total={cases.length} done={results.length} />
      )}

      <MetricCards metrics={metrics} approach={run.approach} />
      {unchecked && <p className="text-xs text-muted">{s.runs.uncheckedNote}</p>}

      <section className="card overflow-x-auto p-0">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="p-3">{s.runs.table.photo}</th>
              <th className="p-3">{s.runs.table.status}</th>
              {!lens && <th className="p-3">{s.runs.table.found}</th>}
              <th className="p-3">{s.runs.table.falseSafe}</th>
              {!lens && <th className="p-3">{s.runs.table.latency}</th>}
              {!lens && <th className="p-3">{s.runs.table.cost}</th>}
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => {
              const r = resultBy.get(c.id);
              const status = statusOf(c.id);
              const url = urls.get(c.photo_path);
              return (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="p-3">
                    <span className="flex items-center gap-3">
                      {url && (
                        // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URLs
                        <img src={url} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" />
                      )}
                      <span className="min-w-0">
                        <span className="block font-semibold">#{c.id}</span>
                        <span className="block truncate text-xs text-muted">{c.venue || s.tests.kind[c.kind]}</span>
                      </span>
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={`font-semibold ${STATUS_CLASS[status]}`}>{s.runs.caseStatus[status]}</span>
                    {!c.checked && <span className={`block text-xs ${STATUS_CLASS.unchecked}`}>{s.runs.caseStatus.unchecked}</span>}
                    {r?.error && <span className="block max-w-56 truncate text-xs text-muted" title={r.error}>{r.error}</span>}
                  </td>
                  {!lens && <td className="p-3">{r && !r.error && c.checked ? `${foundBy.get(c.id) ?? 0} / ${c.gt.length}` : s.dashboard.notApplicable}</td>}
                  <td className={`p-3 font-semibold ${falseSafeBy.get(c.id) ? "text-avoid-ink" : ""}`}>{r && c.checked ? (falseSafeBy.get(c.id) ?? 0) : s.dashboard.notApplicable}</td>
                  {!lens && <td className="p-3">{secs(r?.latency_ms ?? null)}</td>}
                  {!lens && <td className="p-3">{usd(r?.cost_usd ?? null)}</td>}
                  <td className="p-3 text-right">
                    {(r || lens) && (
                      <Link href={`/lab/runs/${run.id}/${c.id}`} className="font-semibold text-brand">
                        {lens ? s.runs.lensAnswer : s.runs.review}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
