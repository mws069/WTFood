"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Play } from "lucide-react";
import { RestrictionIcon } from "@/components/restriction-icon";
import { VerdictPill } from "@/components/verdict-pill";
import { resizeImage } from "@/lib/resize-image";
import { RESTRICTIONS } from "@/lib/restrictions";
import type { Approach } from "@/lib/scan-schema";
import { s } from "@/lib/strings";
import type { Verdict } from "@/lib/verdict";
import type { ResultItem, ScanEvent } from "@/app/api/scan/route";

const APPROACHES: Approach[] = ["A1", "A2", "A3"];

type Column = {
  items: ResultItem[];
  status: "idle" | "running" | "done" | "failed";
  started: number;
  latency: number | null;
  cost: number | null;
};
const idle = (): Column => ({ items: [], status: "idle", started: 0, latency: null, cost: null });

function Summary({ items }: { items: ResultItem[] }) {
  const count = (v: Verdict) => items.filter((i) => i.verdict === v).length;
  return (
    <span className="flex flex-wrap gap-1.5">
      {(["avoid", "check", "ok"] as const).map((v) => (
        <span key={v} className="inline-flex items-center gap-1 text-sm font-semibold">
          <VerdictPill verdict={v} size="sm" /> {count(v)}
        </span>
      ))}
    </span>
  );
}

// One approach: streams its own scan, so the three columns fill in parallel.
function ColumnView({ approach, column, now }: { approach: Approach; column: Column; now: number }) {
  const info = s.demo.approaches[approach];
  const seconds = column.latency !== null ? column.latency / 1000 : column.status === "running" ? (now - column.started) / 1000 : null;
  return (
    <section className="card flex min-w-0 flex-col gap-3">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-extrabold">{info.name}</h2>
        <p className="text-xs text-muted">{info.text}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {seconds !== null && <span className="font-bold tabular-nums">{s.demo.time(seconds.toFixed(1))}</span>}
          {column.status !== "idle" && <span className="text-muted">{s.demo.found(column.items.length)}</span>}
          {column.cost !== null && column.cost > 0 && <span className="text-muted">${column.cost.toFixed(3)}</span>}
        </div>
        {column.items.length > 0 && <Summary items={column.items} />}
      </header>
      {column.status === "running" && column.items.length === 0 && (
        <div className="relative h-24 overflow-hidden rounded-2xl bg-page">
          <div className="animate-scan-line absolute inset-x-0 h-1 bg-brand/60" />
          <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">{s.demo.waiting}</p>
        </div>
      )}
      {column.status === "failed" && <p className="text-sm font-semibold text-avoid-ink">{s.demo.failed}</p>}
      {column.status === "done" && column.items.length === 0 && <p className="text-sm text-muted">{s.demo.noItems}</p>}
      <ul className="flex flex-col divide-y divide-line">
        {column.items.map((item) => (
          <li key={item.position} className="animate-slide-up flex items-start gap-2 py-2">
            <VerdictPill verdict={item.verdict} size="sm" />
            <span className="min-w-0">
              <span className="block font-semibold leading-snug">{item.name_en}</span>
              <span className="block text-sm text-muted" lang="zh-Hant">
                {item.original_text}
              </span>
              {item.reasons[0] && <span className="block text-xs">{item.reasons[0].text}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DemoCompare({ defaultRestrictions }: { defaultRestrictions: string[] }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [restrictions, setRestrictions] = useState<string[]>(defaultRestrictions);
  const [columns, setColumns] = useState<Record<Approach, Column>>({ A1: idle(), A2: idle(), A3: idle() });
  const [now, setNow] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const running = APPROACHES.some((a) => columns[a].status === "running");
  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => setNow(Date.now()), 100);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running]);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.url);
    // Resized and re-encoded like a user scan: no EXIF, small upload.
    const blob = await resizeImage(file, 2000, 0.85);
    setPhoto({ blob, url: URL.createObjectURL(blob) });
    setColumns({ A1: idle(), A2: idle(), A3: idle() });
  }

  async function scan(approach: Approach, blob: Blob) {
    const update = (patch: Partial<Column> | ((c: Column) => Partial<Column>)) =>
      setColumns((all) => ({ ...all, [approach]: { ...all[approach], ...(typeof patch === "function" ? patch(all[approach]) : patch) } }));
    update({ items: [], status: "running", started: Date.now(), latency: null, cost: null });
    const body = new FormData();
    body.append("image", blob, "photo.jpg");
    body.append("approach", approach);
    body.append("restrictions", restrictions.join(","));
    try {
      const response = await fetch("/api/scan", { method: "POST", body });
      if (!response.ok || !response.body) return update({ status: "failed" });
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter((l) => l.trim())) {
          const event = JSON.parse(line) as ScanEvent;
          if (event.type === "item") update((c) => ({ items: [...c.items, event.item] }));
          else if (event.type === "done") update({ status: "done", latency: event.latency_ms, cost: event.cost_usd });
          else update({ status: "failed" });
        }
      }
      update((c) => (c.status === "running" ? { status: "failed" } : {}));
    } catch {
      update({ status: "failed" });
    }
  }

  function start() {
    if (!photo || restrictions.length === 0) return;
    setNow(Date.now());
    for (const a of APPROACHES) void scan(a, photo.blob);
  }

  const toggle = (key: string) => setRestrictions((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  const started = APPROACHES.some((a) => columns[a].status !== "idle");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr] [&>*]:min-w-0">
        <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-line bg-white text-center">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview
            <img src={photo.url} alt="" className="max-h-72 w-full object-contain" />
          ) : (
            <>
              <ImagePlus className="text-brand" size={32} />
              <span className="font-semibold">{s.demo.choosePhoto}</span>
            </>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} disabled={running} />
        </label>
        <div className="card flex flex-col gap-3">
          <div>
            <p className="label">{s.demo.restrictions}</p>
            <p className="text-xs text-muted">{s.demo.restrictionsHelp}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {RESTRICTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={restrictions.includes(r.key)}
                disabled={running}
                onClick={() => toggle(r.key)}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3.5 text-sm font-semibold ${restrictions.includes(r.key) ? "bg-brand text-white" : "bg-page ring-1 ring-line"}`}
              >
                <RestrictionIcon restrictionKey={r.key} size="xs" /> {r.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary mt-auto inline-flex items-center justify-center gap-2 self-start px-6" disabled={!photo || running || restrictions.length === 0} onClick={start}>
            <Play size={18} /> {started ? s.demo.again : s.demo.start}
          </button>
        </div>
      </div>

      {started && (
        <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          {APPROACHES.map((a) => (
            <ColumnView key={a} approach={a} column={columns[a]} now={now} />
          ))}
        </div>
      )}
    </div>
  );
}
