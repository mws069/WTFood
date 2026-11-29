"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { s } from "@/lib/strings";
import { deleteRun } from "../actions";

export function DeleteRun({ runId }: { runId: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-avoid-ink"
      disabled={pending}
      onClick={() => {
        if (window.confirm(s.runs.confirmDelete)) start(() => deleteRun(runId));
      }}
    >
      <Trash2 size={16} /> {s.runs.deleteRun}
    </button>
  );
}
