import { getCurrentProfile } from "@/lib/profile";
import { isCorrect, STUDY_TASKS, studyAnswersSchema } from "@/lib/study";
import { createClient } from "@/lib/supabase/server";

const cell = (v: string | number | boolean | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// One row per participant and task.
export async function GET() {
  const profile = await getCurrentProfile();
  if (profile.role !== "team") return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.from("study_responses").select("id, created_at, answers").order("id");

  const rows: (string | number | boolean | null)[][] = [
    [
      "response_id", "created_at", "task", "restriction",
      "confidence_before", "confidence_after", "correct_before", "correct_after", "unsafe_orders_before", "unsafe_orders_after",
      "choices_before", "choices_after", "understand", "would_use", "background", "own_restriction", "comment",
    ],
  ];
  for (const r of data ?? []) {
    const parsed = studyAnswersSchema.safeParse(r.answers);
    if (!parsed.success) continue;
    const a = parsed.data;
    a.tasks.forEach((t, i) => {
      const task = STUDY_TASKS.find((x) => x.id === t.id) ?? STUDY_TASKS[i];
      const count = (round: "before" | "after", unsafeOnly: boolean) =>
        t[round].choices.filter((c, n) => (unsafeOnly ? task.options[n]?.unsafe && c === "order" : task.options[n] && isCorrect(task.options[n], c))).length;
      rows.push([
        r.id, r.created_at, task.id, task.restriction,
        t.before.confidence, t.after.confidence, count("before", false), count("after", false), count("before", true), count("after", true),
        t.before.choices.join(";"), t.after.choices.join(";"), a.understand, a.wouldUse, a.background, a.ownRestriction, i === 0 ? a.comment : "",
      ]);
    });
  }
  const body = rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wtfood-study-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
