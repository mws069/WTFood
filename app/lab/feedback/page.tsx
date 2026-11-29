import Link from "next/link";
import { Search } from "lucide-react";
import { VerdictPill } from "@/components/verdict-pill";
import { s } from "@/lib/strings";
import { createClient } from "@/lib/supabase/server";
import type { Verdict } from "@/lib/verdict";
import { shortDate } from "../tests/data";
import { DoneButton } from "./done-button";

// Reports from the "Report mistake" button. Who sent them is not shown.
export default async function FeedbackPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("feedback").select("id, approach, item_text, verdict_shown, comment, created_at").order("created_at", { ascending: false });
  const reports = data ?? [];
  const t = s.feedbackInbox;

  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight">{t.title}</h1>
        <p className="mt-1 text-sm text-muted">{t.intro}</p>
      </div>
      {reports.length === 0 ? (
        <p className="card text-center text-muted">{t.empty}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((r) => (
            <li key={r.id} className="card flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                {shortDate(r.created_at)}
                {r.approach && <span className="rounded-full bg-page px-2 py-0.5 font-bold ring-1 ring-line">{r.approach}</span>}
                {r.verdict_shown && <VerdictPill verdict={r.verdict_shown as Verdict} size="sm" />}
              </div>
              <p className="font-bold">{r.item_text || "–"}</p>
              <p className={`text-sm ${r.comment ? "" : "text-muted"}`}>{r.comment || t.noComment}</p>
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                {r.item_text && (
                  <Link href={`/lab/knowledge/dishes?q=${encodeURIComponent(r.item_text)}`} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand">
                    <Search size={16} /> {s.lab.knowledgeBase}
                  </Link>
                )}
                <DoneButton id={r.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
