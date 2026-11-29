"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Play, RotateCcw, Square } from "lucide-react";
import { s } from "@/lib/strings";
import { finishRun, retryCase, runCase } from "../actions";

// Two photos at a time: faster than one, but no flood of model calls.
const PARALLEL = 2;

// The browser drives the run photo by photo, so each server call stays short
// and a closed page loses at most the photos in progress.
export function RunRunner({ runId, pending, failed, total, done }: { runId: number; pending: number[]; failed: number[]; total: number; done: number }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [finished, setFinished] = useState(0);
  const stop = useRef(false);

  async function go(ids: number[], retry: boolean) {
    stop.current = false;
    setStopping(false);
    setRunning(true);
    setFinished(0);
    const queue = [...ids];
    const worker = async () => {
      while (queue.length > 0 && !stop.current) {
        const id = queue.shift()!;
        await (retry ? retryCase(runId, id) : runCase(runId, id)).catch(() => "failed");
        setFinished((n) => n + 1);
        router.refresh();
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (!stop.current && !retry) await finishRun(runId);
    setRunning(false);
    router.refresh();
  }

  if (running) {
    const now = done + finished;
    return (
      <div className="card flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="font-bold">{s.runs.running(Math.min(now, total), total)}</span>
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-2 px-4"
            disabled={stopping}
            onClick={() => {
              stop.current = true;
              setStopping(true);
            }}
          >
            <Square size={16} /> {stopping ? s.runs.stopping : s.runs.stop}
          </button>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-page" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={now}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(now / Math.max(total, 1)) * 100}%` }} />
        </div>
        <p className="text-xs text-muted">{s.runs.keepOpen}</p>
      </div>
    );
  }

  if (pending.length === 0 && failed.length === 0) return null;
  return (
    <div className="card flex flex-wrap items-center gap-3">
      {pending.length > 0 && (
        <button type="button" className="btn-primary inline-flex items-center gap-2 px-6" onClick={() => go(pending, false)}>
          <Play size={18} /> {done === 0 ? s.runs.run : s.runs.continue} ({pending.length})
        </button>
      )}
      {failed.length > 0 && (
        <button type="button" className="btn-secondary inline-flex items-center gap-2 px-5" onClick={() => go(failed, true)}>
          <RotateCcw size={18} /> {s.runs.retry} ({failed.length})
        </button>
      )}
      <p className="w-full text-xs text-muted">{s.runs.keepOpen}</p>
    </div>
  );
}
