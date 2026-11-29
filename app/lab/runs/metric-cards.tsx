import { ratio, type Metrics, type RunApproach } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";
import { pct, secs, usd } from "./format";

export const SAFETY_TARGET = 0.95;

function Card({ label, value, sub, help, tone }: { label: string; value: string; sub?: string; help?: string; tone?: "ok" | "avoid" }) {
  return (
    <div className="card flex flex-col gap-0.5 p-4" title={help}>
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      <span className={`text-2xl font-extrabold ${tone === "ok" ? "text-ok-ink" : tone === "avoid" ? "text-avoid-ink" : ""}`}>{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}

// The headline numbers of one run.
export function MetricCards({ metrics: m, approach }: { metrics: Metrics; approach: RunApproach }) {
  const recall = ratio(m.safetyRecall);
  const lens = approach === "lens";
  const t = s.dashboard.metrics;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <Card
        label={t.safetyRecall}
        value={pct(m.safetyRecall)}
        sub={`${s.dashboard.ofTotal(m.safetyRecall.n, m.safetyRecall.of)} · ${s.dashboard.target(SAFETY_TARGET * 100)}`}
        help={t.safetyRecallHelp}
        tone={recall === null ? undefined : recall >= SAFETY_TARGET ? "ok" : "avoid"}
      />
      <Card label={t.falseSafe} value={String(m.falseSafe.length)} help={t.falseSafeHelp} tone={m.safetyRecall.of === 0 ? undefined : m.falseSafe.length ? "avoid" : "ok"} />
      {!lens && <Card label={t.warningPrecision} value={pct(m.warningPrecision)} sub={`${t.yellowRate} ${pct(m.yellowRate)}`} help={t.warningPrecisionHelp} />}
      {!lens && <Card label={t.detection} value={pct(m.detection)} sub={s.dashboard.ofTotal(m.detection.n, m.detection.of)} help={t.detectionHelp} />}
      {!lens && <Card label={t.translation} value={pct(m.translation)} sub={s.dashboard.ofTotal(m.translation.n, m.translation.of)} help={t.translationHelp} />}
      {!lens && <Card label={t.latency} value={secs(m.latencyMedian)} sub={`p95 ${secs(m.latencyP95)} · ${usd(m.costPerPhoto)}`} help={t.latencyHelp} />}
      {lens && <Card label={t.photos} value={String(m.photos)} sub={`${m.gtItems} ${t.gtItems}`} />}
    </div>
  );
}
