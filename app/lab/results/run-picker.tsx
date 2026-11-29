"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RUN_APPROACHES, type RunApproach } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";
import type { RunOption } from "./data";

// One run per approach; the choice lives in the URL, so a view can be shared.
export function RunPicker({ options, selected }: { options: RunOption[]; selected: Partial<Record<RunApproach, number>> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <div className="flex flex-wrap gap-3">
      {RUN_APPROACHES.map((approach) => {
        const own = options.filter((o) => o.approach === approach);
        if (own.length === 0) return null;
        return (
          <label key={approach} className="flex flex-col gap-1">
            <span className="label">
              {s.runs.short[approach]} · {s.dashboard.pick}
            </span>
            <select
              className="input min-w-48"
              value={selected[approach] ?? "none"}
              onChange={(e) => {
                const next = new URLSearchParams(params.toString());
                next.set(approach, e.target.value);
                router.push(`${pathname}?${next.toString()}`);
              }}
            >
              <option value="none">{s.dashboard.none}</option>
              {own.map((o) => (
                <option key={o.id} value={o.id}>
                  #{o.id} · {s.runs.progress(o.results, o.total)}
                  {o.notes ? ` · ${o.notes}` : ""}
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}
