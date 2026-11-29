"use server";

import { studyAnswersSchema } from "@/lib/study";
import { createClient } from "@/lib/supabase/server";

// Anonymous: no user id, only the answers (also from logged-out visitors).
export async function submitStudy(consent: boolean, answers: unknown): Promise<{ ok: boolean }> {
  const parsed = studyAnswersSchema.safeParse(answers);
  if (!consent || !parsed.success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("study_responses").insert({ consent: true, answers: parsed.data });
  if (error) console.error("study insert failed", error.message);
  return { ok: !error };
}
