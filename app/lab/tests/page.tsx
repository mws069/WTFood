import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { s } from "@/lib/strings";
import { shortDate, signedUrls, teamNames } from "./data";
import { TestCaseGrid, type CaseCard } from "./test-case-grid";

export default async function TestCasesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("test_cases")
    .select("id, photo_path, kind, venue, split, tags, gt_status, created_by, created_at, gt_items(count)")
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const [names, urls] = await Promise.all([teamNames(), signedUrls(rows.map((r) => r.photo_path))]);

  const cases: CaseCard[] = rows.map((r) => ({
    id: r.id,
    photoUrl: urls.get(r.photo_path) ?? null,
    kind: r.kind as CaseCard["kind"],
    venue: r.venue,
    split: r.split as CaseCard["split"],
    tags: r.tags,
    status: r.gt_status as CaseCard["status"],
    items: r.gt_items[0]?.count ?? 0,
    addedBy: s.tests.addedBy(names.get(r.created_by ?? "") ?? s.tests.unknownPerson, shortDate(r.created_at)),
  }));
  const checked = cases.filter((c) => c.status === "checked").length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-extrabold tracking-tight">{s.tests.title}</h1>
          <p className="mt-1 text-sm text-muted">{s.tests.intro}</p>
          <p className="mt-1 text-sm font-semibold">{s.tests.count(cases.length, checked)}</p>
        </div>
        <Link href="/lab/tests/new" className="btn-primary inline-flex items-center gap-2 px-5">
          <Plus size={20} /> {s.tests.upload}
        </Link>
      </div>
      <TestCaseGrid cases={cases} />
    </>
  );
}
