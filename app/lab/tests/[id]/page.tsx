import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { GtStatus, GtTag, Split } from "@/lib/lab";
import type { Kind } from "@/lib/scan-schema";
import { createClient } from "@/lib/supabase/server";
import { s } from "@/lib/strings";
import { shortDate, signedUrls, teamNames } from "../data";
import { TestCaseEditor } from "./test-case-editor";

// The model suggestion reads a whole menu photo: give it time.
export const maxDuration = 120;

export default async function TestCasePage({ params }: PageProps<"/lab/tests/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const supabase = await createClient();
  const { data: tc } = await supabase.from("test_cases").select("*").eq("id", id).maybeSingle();
  if (!tc) notFound();
  const { data: items } = await supabase
    .from("gt_items")
    .select("id, text_zh, name_en, ingredient_keys, violates, tags, source")
    .eq("test_case_id", id)
    .order("position")
    .order("id");
  const [names, urls] = await Promise.all([teamNames(), signedUrls([tc.photo_path])]);
  const name = (uid: string | null) => names.get(uid ?? "") ?? s.tests.unknownPerson;

  return (
    <>
      <Link href="/lab/tests" className="inline-flex min-h-10 items-center gap-1 self-start text-sm font-medium text-muted">
        <ArrowLeft size={18} /> {s.tests.title}
      </Link>
      <TestCaseEditor
        id={id}
        photoUrl={urls.get(tc.photo_path) ?? null}
        status={tc.gt_status as GtStatus}
        addedBy={s.tests.addedBy(name(tc.created_by), shortDate(tc.created_at))}
        checkedBy={tc.checked_at ? s.tests.checkedBy(name(tc.checked_by), shortDate(tc.checked_at)) : null}
        meta={{
          kind: tc.kind as Kind,
          venue: tc.venue ?? "",
          source: tc.source ?? "",
          split: tc.split as Split,
          tags: tc.tags.join(", "),
          notes: tc.notes ?? "",
        }}
        items={(items ?? []).map((i) => ({
          id: i.id,
          text_zh: i.text_zh,
          name_en: i.name_en ?? "",
          ingredient_keys: i.ingredient_keys,
          violates: i.violates,
          tags: i.tags as GtTag[],
          source: i.source as "manual" | "model",
        }))}
      />
    </>
  );
}
