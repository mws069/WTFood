"use client";

import Link from "next/link";
import { useState } from "react";
import type { GtStatus, Split } from "@/lib/lab";
import type { Kind } from "@/lib/scan-schema";
import { s } from "@/lib/strings";
import { StatusPill } from "./status-pill";

export type CaseCard = {
  id: number;
  photoUrl: string | null;
  kind: Kind;
  venue: string | null;
  split: Split;
  tags: string[];
  status: GtStatus;
  items: number;
  addedBy: string;
};

const FILTERS = ["all", "test", "kb", "open"] as const;
type Filter = (typeof FILTERS)[number];

function matches(c: CaseCard, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "open") return c.status !== "checked";
  return c.split === filter;
}

export function TestCaseGrid({ cases }: { cases: CaseCard[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = cases.filter((c) => matches(c, filter));

  if (cases.length === 0) return <p className="card text-center text-muted">{s.tests.empty}</p>;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold ${filter === f ? "bg-ink text-white" : "bg-white ring-1 ring-line"}`}
          >
            {s.tests.filters[f]} ({cases.filter((c) => matches(c, f)).length})
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {shown.map((c) => (
          <li key={c.id}>
            <Link href={`/lab/tests/${c.id}`} className="card flex h-full flex-col gap-2 p-2 active:scale-[0.99]">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-page">
                {c.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URLs
                  <img src={c.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
                )}
                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white">#{c.id}</span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5 px-1">
                <StatusPill status={c.status} />
                <span className="text-xs text-muted">{s.tests.items(c.items)}</span>
              </span>
              <span className="truncate px-1 text-sm font-semibold">{c.venue || s.tests.kind[c.kind]}</span>
              <span className="px-1 text-xs text-muted">
                {s.tests.split[c.split]} · {c.addedBy}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
