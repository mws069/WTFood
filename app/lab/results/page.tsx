import Link from "next/link";
import { FileDown } from "lucide-react";
import { ratio, type Metrics, type RunApproach } from "@/lib/lab-metrics";
import { restrictionByKey } from "@/lib/restrictions";
import { s } from "@/lib/strings";
import { ApproachPill } from "../runs/approach-pill";
import { pct, secs, usd } from "../runs/format";
import { Charts, type ChartData } from "./charts";
import { loadDashboard, type ApproachResult } from "./data";
import { RunPicker } from "./run-picker";

const toPct = (r: Parameters<typeof ratio>[0]) => {
  const v = ratio(r);
  return v === null ? null : Math.round(v * 1000) / 10;
};

const t = s.dashboard.metrics;
const ROWS: { label: string; help?: string; value: (m: Metrics) => string; lens?: boolean }[] = [
  { label: t.safetyRecall, help: t.safetyRecallHelp, value: (m) => `${pct(m.safetyRecall)} (${s.dashboard.ofTotal(m.safetyRecall.n, m.safetyRecall.of)})`, lens: true },
  { label: t.falseSafe, help: t.falseSafeHelp, value: (m) => String(m.falseSafe.length), lens: true },
  { label: t.warningPrecision, help: t.warningPrecisionHelp, value: (m) => pct(m.warningPrecision) },
  { label: t.yellowRate, help: t.yellowRateHelp, value: (m) => pct(m.yellowRate) },
  { label: t.detection, help: t.detectionHelp, value: (m) => `${pct(m.detection)} (${s.dashboard.ofTotal(m.detection.n, m.detection.of)})` },
  { label: t.translation, help: t.translationHelp, value: (m) => `${pct(m.translation)} (${s.dashboard.ofTotal(m.translation.n, m.translation.of)})` },
  { label: t.latency, help: t.latencyHelp, value: (m) => `${secs(m.latencyMedian)} / ${secs(m.latencyP95)}` },
  { label: t.cost, value: (m) => usd(m.costPerPhoto) },
  { label: t.photos, value: (m) => String(m.photos), lens: true },
  { label: t.gtItems, value: (m) => String(m.gtItems), lens: true },
  { label: t.errors, value: (m) => String(m.errors) },
];

function Head({ results }: { results: ApproachResult[] }) {
  return (
    <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
      <tr>
        <th className="p-3" />
        {results.map((r) => (
          <th key={r.approach} className="p-3">
            <Link href={`/lab/runs/${r.runId}`} className="inline-flex items-center gap-1.5">
              <ApproachPill approach={r.approach} /> <span className="normal-case">#{r.runId}</span>
            </Link>
          </th>
        ))}
      </tr>
    </thead>
  );
}

// A breakdown table: one row per group, safety recall (and dangerous greens) per approach.
function Breakdown({ title, results, pick, labelOf }: { title: string; results: ApproachResult[]; pick: (r: ApproachResult) => { key: string; metrics: Metrics }[]; labelOf: (key: string) => string }) {
  const keys = [...new Set(results.flatMap((r) => pick(r).filter((g) => g.metrics.gtItems > 0).map((g) => g.key)))];
  return (
    <section className="card overflow-x-auto p-0">
      <h2 className="p-3 pb-0 font-bold">{title}</h2>
      {keys.length === 0 ? (
        <p className="p-3 text-sm text-muted">{s.dashboard.breakdown.none}</p>
      ) : (
        <table className="w-full text-left text-sm">
          <Head results={results} />
          <tbody>
            {keys.map((key) => (
              <tr key={key} className="border-b border-line last:border-0">
                <td className="p-3 font-medium">{labelOf(key)}</td>
                {results.map((r) => {
                  const m = pick(r).find((g) => g.key === key)?.metrics;
                  return (
                    <td key={r.approach} className="p-3">
                      {m && m.safetyRecall.of > 0 ? (
                        <>
                          {pct(m.safetyRecall)} <span className="text-xs text-muted">({m.falseSafe.length} / {m.safetyRecall.of})</span>
                        </>
                      ) : (
                        s.dashboard.notApplicable
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function ResultsPage({ searchParams }: PageProps<"/lab/results">) {
  const params = await searchParams;
  const { options, results } = await loadDashboard(params);
  const selected = Object.fromEntries(results.map((r) => [r.approach, r.runId])) as Partial<Record<RunApproach, number>>;
  const query = new URLSearchParams(Object.entries(selected).map(([k, v]) => [k, String(v)]));
  for (const [k, v] of Object.entries(params)) if (v === "none") query.set(k, "none");

  const restrictionLabel = (key: string) => restrictionByKey(key)?.label ?? key;
  const nonLens = results.filter((r) => r.approach !== "lens");
  const chart: ChartData = {
    approaches: results.map((r) => r.approach),
    safety: results.map((r) => ({ approach: r.approach, value: toPct(r.metrics.safetyRecall) })),
    quality: [
      { metric: t.warningPrecision, ...Object.fromEntries(nonLens.map((r) => [r.approach, toPct(r.metrics.warningPrecision)])) },
      { metric: t.yellowRate, ...Object.fromEntries(nonLens.map((r) => [r.approach, toPct(r.metrics.yellowRate)])) },
      { metric: t.detection, ...Object.fromEntries(nonLens.map((r) => [r.approach, toPct(r.metrics.detection)])) },
      { metric: t.translation, ...Object.fromEntries(nonLens.map((r) => [r.approach, toPct(r.metrics.translation)])) },
    ],
    latency: nonLens.map((r) => ({
      approach: r.approach,
      median: r.metrics.latencyMedian === null ? null : r.metrics.latencyMedian / 1000,
      p95: r.metrics.latencyP95 === null ? null : r.metrics.latencyP95 / 1000,
    })),
    byRestriction: (results[0]?.breakdowns.byRestriction ?? [])
      .filter((g) => results.some((r) => (r.breakdowns.byRestriction.find((x) => x.key === g.key)?.metrics.safetyRecall.of ?? 0) > 0))
      .map((g) => ({
        restriction: restrictionLabel(g.key),
        ...Object.fromEntries(results.map((r) => [r.approach, toPct(r.breakdowns.byRestriction.find((x) => x.key === g.key)!.metrics.safetyRecall)])),
      })),
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-extrabold tracking-tight">{s.dashboard.title}</h1>
          <p className="mt-1 text-sm text-muted">{s.dashboard.intro}</p>
        </div>
        {results.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <a href={`/lab/results/export?type=metrics&${query}`} className="btn-secondary inline-flex items-center gap-2 px-4">
              <FileDown size={18} /> {s.dashboard.exportMetrics}
            </a>
            <a href={`/lab/results/export?type=items&${query}`} className="btn-secondary inline-flex items-center gap-2 px-4">
              <FileDown size={18} /> {s.dashboard.exportItems}
            </a>
          </div>
        )}
      </div>

      {options.length === 0 ? (
        <p className="card text-center text-muted">{s.dashboard.noRuns}</p>
      ) : (
        <>
          <RunPicker options={options} selected={selected} />
          {results.length > 0 && (
            <>
              <section className="card overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <Head results={results} />
                  <tbody>
                    {ROWS.map((row) => (
                      <tr key={row.label} className="border-b border-line last:border-0">
                        <td className="p-3 font-medium" title={row.help}>
                          {row.label}
                          {row.help && <span className="block text-xs font-normal text-muted">{row.help}</span>}
                        </td>
                        {results.map((r) => (
                          <td key={r.approach} className="p-3 font-semibold">
                            {r.approach === "lens" && !row.lens ? s.dashboard.notApplicable : row.value(r.metrics)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <Charts data={chart} />

              <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
                <Breakdown title={s.dashboard.breakdown.byKind} results={results} pick={(r) => r.breakdowns.byKind} labelOf={(k) => s.tests.kind[k as keyof typeof s.tests.kind] ?? k} />
                <Breakdown
                  title={s.dashboard.breakdown.byTag}
                  results={results}
                  pick={(r) => r.breakdowns.byTag}
                  labelOf={(k) => s.tests.gt.tagLabels[k as keyof typeof s.tests.gt.tagLabels] ?? k}
                />
              </div>
              <Breakdown title={s.dashboard.breakdown.byRestriction} results={results} pick={(r) => r.breakdowns.byRestriction} labelOf={restrictionLabel} />

              <section className="card flex flex-col gap-3">
                <h2 className="font-bold">{s.dashboard.falseSafeList}</h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  {results.map((r) => (
                    <div key={r.approach} className="flex min-w-0 flex-col gap-1">
                      <span className="flex items-center gap-2 font-semibold">
                        <ApproachPill approach={r.approach} /> {r.metrics.falseSafe.length}
                      </span>
                      {r.metrics.falseSafe.length === 0 ? (
                        <span className="text-sm text-muted">{s.dashboard.noFalseSafe}</span>
                      ) : (
                        <ul className="max-h-72 overflow-y-auto text-sm">
                          {r.metrics.falseSafe.map((f) => (
                            <li key={`${f.gt_item_id}-${f.restriction}`}>
                              <Link href={`/lab/runs/${r.runId}/${f.test_case_id}`} className="text-brand">
                                #{f.test_case_id}
                              </Link>{" "}
                              {f.text_zh} · {restrictionLabel(f.restriction)} · <span className="text-muted">{s.dashboard.falseSafeWhy[f.why]}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
