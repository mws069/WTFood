import Link from "next/link";
import { ExternalLink, FileDown } from "lucide-react";
import { s } from "@/lib/strings";
import { BACKGROUNDS, studyAnswersSchema, summarize } from "@/lib/study";
import { createClient } from "@/lib/supabase/server";
import { pct } from "../runs/format";
import { StudyChart } from "./study-chart";

const TARGET = 0.85;
const avg = (v: number | null) => (v === null ? s.dashboard.notApplicable : v.toFixed(2));

export default async function StudyResultsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("study_responses").select("id, created_at, answers").order("created_at", { ascending: false });
  // Only complete answers of the current version count (test rows are ignored).
  const valid = (data ?? []).flatMap((r) => {
    const parsed = studyAnswersSchema.safeParse(r.answers);
    return parsed.success ? [{ id: r.id, created_at: r.created_at, answers: parsed.data }] : [];
  });
  const sum = summarize(valid.map((v) => v.answers));
  const n = sum.participants;
  const share = (k: number) => (n ? k / n : null);
  const t = s.studyResults;

  const tiles: { label: string; value: string; sub?: string; tone?: "ok" | "avoid" }[] = [
    { label: t.participants, value: String(n) },
    {
      label: t.confident,
      value: pct(share(sum.confidentWithApp)),
      sub: `${s.dashboard.ofTotal(sum.confidentWithApp, n)} · ${s.dashboard.target(TARGET * 100)}`,
      tone: n ? (sum.confidentWithApp / n >= TARGET ? "ok" : "avoid") : undefined,
    },
    { label: t.confidentWithout, value: pct(share(sum.confidentWithout)), sub: s.dashboard.ofTotal(sum.confidentWithout, n) },
    { label: t.avgConfidence, value: `${avg(sum.avgConfidence.before)} → ${avg(sum.avgConfidence.after)}`, sub: `${t.before} → ${t.after}` },
    { label: t.correct, value: `${pct(sum.correctRate.before)} → ${pct(sum.correctRate.after)}`, sub: `${t.before} → ${t.after}` },
    { label: t.unsafeOrders, value: `${sum.unsafeOrders.before} → ${sum.unsafeOrders.after}`, sub: `${t.before} → ${t.after}` },
    { label: t.understand, value: avg(sum.understand), sub: "1–5" },
    { label: t.wouldUse, value: avg(sum.wouldUse), sub: "1–5" },
  ];

  const backgrounds = BACKGROUNDS.map((b) => ({ key: b, count: valid.filter((v) => v.answers.background === b).length }));
  const comments = valid.filter((v) => v.answers.comment);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-extrabold tracking-tight">{t.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/study" target="_blank" className="btn-secondary inline-flex items-center gap-2 px-4">
            <ExternalLink size={18} /> {t.open}
          </Link>
          {n > 0 && (
            <a href="/lab/study/export" className="btn-secondary inline-flex items-center gap-2 px-4">
              <FileDown size={18} /> {t.export}
            </a>
          )}
        </div>
      </div>

      {n === 0 ? (
        <p className="card text-muted">
          {t.none}
          <span className="font-semibold text-ink">wtfood.maximilian-schiller.com/study</span>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((tile) => (
              <div key={tile.label} className="card flex flex-col gap-0.5 p-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{tile.label}</span>
                <span className={`text-2xl font-extrabold ${tile.tone === "ok" ? "text-ok-ink" : tile.tone === "avoid" ? "text-avoid-ink" : ""}`}>{tile.value}</span>
                {tile.sub && <span className="text-xs text-muted">{tile.sub}</span>}
              </div>
            ))}
          </div>
          <StudyChart
            data={[
              { metric: t.confident, before: (share(sum.confidentWithout) ?? 0) * 100, after: (share(sum.confidentWithApp) ?? 0) * 100 },
              { metric: t.correct, before: (sum.correctRate.before ?? 0) * 100, after: (sum.correctRate.after ?? 0) * 100 },
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <section className="card flex flex-col gap-2">
              <h2 className="font-bold">{t.background}</h2>
              <ul className="text-sm">
                {backgrounds.map((b) => (
                  <li key={b.key} className="flex justify-between border-b border-line py-1.5 last:border-0">
                    <span>{s.study.backgrounds[b.key]}</span>
                    <span className="font-semibold">{b.count}</span>
                  </li>
                ))}
                <li className="flex justify-between py-1.5">
                  <span>{s.study.ownRestriction.replace(" (optional)", "")}</span>
                  <span className="font-semibold">
                    {valid.filter((v) => v.answers.ownRestriction).length} / {n}
                  </span>
                </li>
              </ul>
            </section>
            <section className="card flex flex-col gap-2">
              <h2 className="font-bold">{t.comments}</h2>
              {comments.length === 0 ? (
                <p className="text-sm text-muted">{s.dashboard.noFalseSafe}</p>
              ) : (
                <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto text-sm">
                  {comments.map((c) => (
                    <li key={c.id} className="rounded-xl bg-page p-3">
                      {c.answers.comment}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

