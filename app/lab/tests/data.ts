import { createClient } from "@/lib/supabase/server";

// Names of team members, to show who added and checked what.
export async function teamNames(): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, username").eq("role", "team");
  return new Map((data ?? []).map((p) => [p.id, p.username ?? p.id.slice(0, 8)]));
}

// Photos are private: short-lived signed links for the team's browser.
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.storage.from("lab-photos").createSignedUrls(paths, 60 * 60);
  return new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Hong_Kong" });
}
