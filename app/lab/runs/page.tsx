import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { RunApproach } from "@/lib/lab-metrics";
import { createClient } from "@/lib/supabase/server";
import { s } from "@/lib/strings";
import { shortDate, teamNames } from "../tests/data";
import { ApproachPill } from "./approach-pill";
import { NewRunForm } from "./new-run-form";

export default async function RunsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("runs")
    .select("id, approach, test_case_ids, started_by, started_at, finished_at, notes, run_results(count)")
    .order("started_at", { ascending: false });
  const runs = data ?? [];
  const names = await teamNames();

  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight">{s.runs.title}</h1>
        <p className="mt-1 text-sm text-muted">{s.runs.intro}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_24rem] [&>*]:min-w-0">
        <section className="flex flex-col gap-2">
          {runs.length === 0 && <p className="card text-center text-muted">{s.runs.empty}</p>}
          {runs.map((run) => {
            const done = run.run_results[0]?.count ?? 0;
            return (
              <Link key={run.id} href={`/lab/runs/${run.id}`} className="card flex items-center gap-3 active:scale-[0.99]">
                <ApproachPill approach={run.approach as RunApproach} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">
                    #{run.id} · {s.runs.progress(done, run.test_case_ids.length)}
                    {run.finished_at && <span className="ml-2 text-sm font-semibold text-ok-ink">{s.runs.finished}</span>}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {s.runs.startedBy(names.get(run.started_by ?? "") ?? s.tests.unknownPerson, shortDate(run.started_at))}
                    {run.notes && ` · ${run.notes}`}
                  </span>
                </span>
                <ChevronRight className="shrink-0 text-muted" />
              </Link>
            );
          })}
        </section>
        <NewRunForm />
      </div>
    </>
  );
}
