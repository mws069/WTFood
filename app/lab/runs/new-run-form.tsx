"use client";

import { useState, useTransition } from "react";
import { FormMessage } from "@/components/auth-shell";
import { RUN_APPROACHES, type RunApproach } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";
import { Choice } from "../tests/meta-fields";
import { createRun } from "./actions";

const SCOPES = ["checked", "all"] as const;

export function NewRunForm() {
  const [approach, setApproach] = useState<RunApproach>("A3");
  const [scope, setScope] = useState<(typeof SCOPES)[number]>("all");
  const [useCache, setUseCache] = useState(true);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await createRun({ approach, scope, use_cache: useCache, notes });
      if (result?.error) setError(result.error === "empty" ? s.runs.noPhotos : s.tests.errors.generic);
    });
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-4">
      <h2 className="text-lg font-bold">{s.runs.newRun}</h2>
      <div>
        <Choice label={s.runs.approach} options={RUN_APPROACHES} value={approach} onChange={setApproach} text={(v) => s.runs.approaches[v]} />
        {approach === "lens" && <p className="mt-1 text-xs text-muted">{s.runs.lensHelp}</p>}
      </div>
      <div>
        <Choice label={s.runs.scope} options={SCOPES} value={scope} onChange={setScope} text={(v) => s.runs.scopes[v]} />
        <p className="mt-1 text-xs text-muted">{s.runs.scopeHelp}</p>
      </div>
      {approach !== "lens" && (
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={useCache} onChange={(e) => setUseCache(e.target.checked)} className="size-5 accent-brand" />
          {s.runs.useCache}
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="label">{s.runs.notes}</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={s.runs.notesPlaceholder} maxLength={1000} className="input" />
      </label>
      {error && <FormMessage kind="error" text={error} />}
      <button type="submit" className="btn-primary self-start px-6" disabled={pending}>
        {s.runs.start}
      </button>
    </form>
  );
}
