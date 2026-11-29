import { createClient } from "@/lib/supabase/server";
import { DishTable } from "./dish-table";

// ?q= pre-fills the search (links from the feedback inbox).
export default async function LabDishesPage({ searchParams }: PageProps<"/lab/knowledge/dishes">) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("dishes")
    .select("id, name_zh, aliases, jyutping, name_en, category, status, updated_at")
    .order("updated_at", { ascending: false });
  return <DishTable dishes={data ?? []} initialQuery={typeof q === "string" ? q : ""} />;
}
