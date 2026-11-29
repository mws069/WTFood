"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CircleX, Undo2 } from "lucide-react";
import { VerdictPill } from "@/components/verdict-pill";
import type { ItemRow, RunApproach } from "@/lib/lab-metrics";
import { restrictionByKey } from "@/lib/restrictions";
import { s } from "@/lib/strings";
import { saveLens, saveMatch } from "../../actions";

type Predicted = { index: number; text: string; name_en: string };

function YesNo({ value, onChange, disabled }: { value: boolean | null; onChange: (v: boolean | null) => void; disabled?: boolean }) {
  const button = (v: boolean, label: string, on: string) => (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={value === v}
      onClick={() => onChange(value === v ? null : v)}
      className={`min-h-10 rounded-full px-4 text-sm font-semibold ${value === v ? on : "bg-page ring-1 ring-line"}`}
    >
      {label}
    </button>
  );
  return (
    <span className="flex gap-2">
      {button(true, s.review.yes, "bg-ok text-white")}
      {button(false, s.review.no, "bg-avoid text-white")}
    </span>
  );
}

const restrictionLabel = (key: string) => restrictionByKey(key)?.label ?? key;

export function ReviewList({
  runId,
  caseId,
  approach,
  resultId,
  rows,
  predicted,
}: {
  runId: number;
  caseId: number;
  approach: RunApproach;
  resultId: number | null;
  rows: ItemRow[];
  predicted: Predicted[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const lens = approach === "lens";

  function save(action: () => Promise<{ ok: boolean }>) {
    setError(false);
    start(async () => {
      const { ok } = await action();
      if (!ok) setError(true);
      router.refresh();
    });
  }

  if (lens) {
    const relevant = rows.filter((r) => r.violates.length > 0);
    if (relevant.length === 0) return <p className="card text-muted">{s.review.lensNoItems}</p>;
    const answered = relevant.filter((r) => r.lens_noticed !== null).length;
    return (
      <section className="flex flex-col gap-2">
        <p className="text-sm font-semibold">{s.review.lensAnswered(answered, relevant.length)}</p>
        {error && <p className="text-sm text-avoid-ink">{s.review.saveFailed}</p>}
        {relevant.map((row) => (
          <article key={row.gt_item_id} className="card flex flex-col gap-2">
            <Expected row={row} />
            <p className="text-sm font-medium">{s.review.lensQuestion}</p>
            <YesNo value={row.lens_noticed} disabled={pending} onChange={(v) => save(() => saveLens(runId, caseId, row.gt_item_id, v))} />
          </article>
        ))}
      </section>
    );
  }

  if (resultId === null) return null;
  return (
    <section className="flex flex-col gap-2">
      {error && <p className="text-sm text-avoid-ink">{s.review.saveFailed}</p>}
      {rows.map((row) => (
        <article key={row.gt_item_id} className="card flex flex-col gap-3">
          <Expected row={row} />
          <div className="flex flex-col gap-1">
            <span className="label flex items-center gap-2">
              {s.review.matchedTo}
              <span className="font-normal text-muted">({row.manual ? s.review.manual : s.review.auto})</span>
              {row.manual && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand"
                  disabled={pending}
                  onClick={() => save(() => saveMatch(resultId, row.gt_item_id, { manual: false, predicted_index: null, name_correct: null }))}
                >
                  <Undo2 size={14} /> {s.review.resetMatch}
                </button>
              )}
            </span>
            <select
              className="input"
              value={row.predicted_index ?? "none"}
              disabled={pending}
              onChange={(e) => {
                const value = e.target.value === "none" ? null : Number(e.target.value);
                save(() => saveMatch(resultId, row.gt_item_id, { manual: true, predicted_index: value, name_correct: null }));
              }}
            >
              <option value="none">{s.review.notFound}</option>
              {predicted.map((p) => (
                <option key={p.index} value={p.index}>
                  {p.index + 1}. {p.text} · {p.name_en}
                </option>
              ))}
            </select>
          </div>

          {row.verdicts ? (
            <>
              <div className="flex flex-col gap-1">
                <span className="label">{s.review.predicted}</span>
                <span className="font-semibold">{row.predicted_name_en}</span>
                {row.violates.length > 0 && (
                  <span className="flex flex-wrap gap-1.5">
                    {row.violates.map((r) => (
                      <span key={r} className="inline-flex items-center gap-1 text-xs">
                        {restrictionLabel(r)} <VerdictPill verdict={row.verdicts![r] ?? "check"} size="sm" />
                      </span>
                    ))}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">{s.review.nameCorrect}</span>
                <YesNo
                  value={row.name_correct}
                  disabled={pending}
                  onChange={(v) =>
                    save(() => saveMatch(resultId, row.gt_item_id, { name_correct: v, predicted_index: row.predicted_index, manual: row.manual }))
                  }
                />
              </div>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-sm font-bold text-avoid-ink">
              <CircleX size={16} /> {s.review.notFound}
            </span>
          )}
        </article>
      ))}
    </section>
  );
}

function Expected({ row }: { row: ItemRow }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="label">{s.review.expected}</span>
      <span className="text-lg font-bold">{row.text_zh}</span>
      <span className="text-sm text-muted">{row.gt_name_en}</span>
      <span className="text-xs">
        {row.violates.length > 0 ? (
          <>
            <span className="text-muted">{s.review.notSuitable}: </span>
            {row.violates.map(restrictionLabel).join(", ")}
          </>
        ) : (
          <span className="text-muted">{s.review.nothing}</span>
        )}
      </span>
    </div>
  );
}
