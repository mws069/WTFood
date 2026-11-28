"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { suggestGroundTruth } from "@/lib/lab-suggest";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { gtItemsSchema, newTestCaseSchema, testCaseSchema } from "@/lib/validation";

export type LabError = "invalid" | "duplicate" | "notChecked" | "noItems" | "model" | "generic";
type Result = { error: LabError } | { ok: true };

const BUCKET = "lab-photos";

// The team check gives a clear error; Row Level Security enforces it anyway.
async function teamClient() {
  const profile = await getCurrentProfile();
  if (profile.role !== "team") throw new Error("Team only");
  return { profile, supabase: await createClient() };
}

function refresh(id?: number) {
  revalidatePath("/lab/tests");
  if (id) revalidatePath(`/lab/tests/${id}`);
}

// ---------------------------------------------------------------- test cases

// The photo is already in Storage (uploaded from the browser); this adds its row.
export async function createTestCase(input: unknown): Promise<{ error: LabError } | { id: number }> {
  const parsed = newTestCaseSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { supabase } = await teamClient();
  const { data, error } = await supabase.from("test_cases").insert(parsed.data).select("id").single();
  if (error) return { error: error.code === "23505" ? "duplicate" : "generic" };
  refresh();
  return { id: data.id };
}

export async function updateTestCase(id: number, input: unknown): Promise<Result> {
  const parsed = testCaseSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { supabase } = await teamClient();
  const { error } = await supabase.from("test_cases").update(parsed.data).eq("id", id);
  if (error) return { error: "generic" };
  refresh(id);
  return { ok: true };
}

export async function deleteTestCase(id: number): Promise<Result> {
  const { supabase } = await teamClient();
  const { data: row } = await supabase.from("test_cases").select("photo_path").eq("id", id).single();
  const { error } = await supabase.from("test_cases").delete().eq("id", id);
  if (error) return { error: "generic" };
  // Only remove the photo once no other row uses it (there is none: the hash is unique).
  if (row) await supabase.storage.from(BUCKET).remove([row.photo_path]);
  refresh();
  redirect("/lab/tests");
}

// ---------------------------------------------------------------- ground truth

// Saves the whole list: updates kept items (their ids stay, so matches from
// later runs stay valid), adds new ones and deletes removed ones.
export async function saveGtItems(testCaseId: number, input: unknown): Promise<{ error: LabError } | { ok: true; ids: number[] }> {
  const parsed = gtItemsSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { supabase } = await teamClient();
  const items = parsed.data;

  const { data: existing, error: readError } = await supabase.from("gt_items").select("id").eq("test_case_id", testCaseId);
  if (readError) return { error: "generic" };
  const keep = new Set(items.map((i) => i.id).filter((id): id is number => id !== null));
  const remove = existing.map((r) => r.id).filter((id) => !keep.has(id));
  if (remove.length) {
    const { error } = await supabase.from("gt_items").delete().in("id", remove);
    if (error) return { error: "generic" };
  }

  const ids: number[] = [];
  for (const [position, { id, ...item }] of items.entries()) {
    const row = { ...item, position, test_case_id: testCaseId };
    const { data, error } = id
      ? await supabase.from("gt_items").update(row).eq("id", id).eq("test_case_id", testCaseId).select("id").single()
      : await supabase.from("gt_items").insert(row).select("id").single();
    if (error) return { error: "generic" };
    ids.push(data.id);
  }

  // A photo with answers that nobody has checked yet is "suggested".
  const { data: tc } = await supabase.from("test_cases").select("gt_status").eq("id", testCaseId).single();
  const status = items.length === 0 ? "empty" : tc?.gt_status === "checked" ? "checked" : "suggested";
  await supabase
    .from("test_cases")
    .update(status === "checked" ? { gt_status: status } : { gt_status: status, checked_by: null, checked_at: null })
    .eq("id", testCaseId);

  refresh(testCaseId);
  return { ok: true, ids };
}

export async function setChecked(testCaseId: number, checked: boolean): Promise<Result> {
  const { profile, supabase } = await teamClient();
  if (checked) {
    const { count } = await supabase.from("gt_items").select("id", { count: "exact", head: true }).eq("test_case_id", testCaseId);
    if (!count) return { error: "noItems" };
  }
  const { error } = await supabase
    .from("test_cases")
    .update(
      checked
        ? { gt_status: "checked", checked_by: profile.id, checked_at: new Date().toISOString() }
        : { gt_status: "suggested", checked_by: null, checked_at: null },
    )
    .eq("id", testCaseId);
  if (error) return { error: "generic" };
  refresh(testCaseId);
  return { ok: true };
}

// A first version of the answers from the model. Replaces all items; the photo
// is "not checked" afterwards.
export async function suggestItems(testCaseId: number): Promise<Result> {
  const { supabase } = await teamClient();
  const { data: tc } = await supabase.from("test_cases").select("photo_path").eq("id", testCaseId).single();
  if (!tc) return { error: "generic" };
  const { data: photo, error: downloadError } = await supabase.storage.from(BUCKET).download(tc.photo_path);
  if (downloadError || !photo) return { error: "generic" };

  let suggested;
  try {
    suggested = await suggestGroundTruth(photo);
  } catch (e) {
    console.error("suggestItems", e);
    return { error: "model" };
  }

  const { error: deleteError } = await supabase.from("gt_items").delete().eq("test_case_id", testCaseId);
  if (deleteError) return { error: "generic" };
  if (suggested.length) {
    const rows = suggested.map((item, position) => ({ ...item, position, test_case_id: testCaseId, source: "model" }));
    const { error } = await supabase.from("gt_items").insert(rows);
    if (error) return { error: "generic" };
  }
  await supabase
    .from("test_cases")
    .update({ gt_status: suggested.length ? "suggested" : "empty", checked_by: null, checked_at: null })
    .eq("id", testCaseId);
  refresh(testCaseId);
  return { ok: true };
}

// Knowledge-base photos: every checked item that is not a dish yet becomes a
// draft dish (the team verifies it in the knowledge-base editor).
export async function addItemsToKnowledgeBase(testCaseId: number): Promise<{ error: LabError } | { added: number }> {
  const { supabase } = await teamClient();
  const { data: tc } = await supabase.from("test_cases").select("gt_status").eq("id", testCaseId).single();
  if (tc?.gt_status !== "checked") return { error: "notChecked" };
  const { data: items } = await supabase.from("gt_items").select("text_zh, name_en, ingredient_keys").eq("test_case_id", testCaseId);
  const { data: dishes } = await supabase.from("dishes").select("name_zh, aliases");
  if (!items || !dishes) return { error: "generic" };

  const known = new Set(dishes.flatMap((d) => [d.name_zh, ...d.aliases]));
  const fresh = items.filter((i) => i.name_en && /\p{Script=Han}/u.test(i.text_zh) && !known.has(i.text_zh));
  const unique = fresh.filter((i, n) => fresh.findIndex((j) => j.text_zh === i.text_zh) === n);
  if (unique.length) {
    const rows = unique.map((i) => ({
      name_zh: i.text_zh,
      name_en: i.name_en as string,
      ingredients: i.ingredient_keys.map((key) => ({ key, certainty: "usually" })),
      status: "draft",
    }));
    const { error } = await supabase.from("dishes").insert(rows);
    if (error) return { error: "generic" };
  }
  revalidatePath("/lab/knowledge/dishes");
  return { added: unique.length };
}
