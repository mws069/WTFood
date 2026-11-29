"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export async function deleteFeedback(id: number) {
  const profile = await getCurrentProfile();
  if (profile.role !== "team") throw new Error("Team only");
  const supabase = await createClient();
  await supabase.from("feedback").delete().eq("id", id);
  revalidatePath("/lab/feedback");
}
