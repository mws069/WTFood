"use client";

import { SPLITS, type Split } from "@/lib/lab";
import { KINDS, type Kind } from "@/lib/scan-schema";
import { s } from "@/lib/strings";

export type Meta = { kind: Kind; venue: string; source: string; split: Split; tags: string; notes: string };

export function Choice<T extends string>({ label, options, value, onChange, text }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void; text: (v: T) => string }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="label mb-1">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ${value === o ? "bg-brand text-white" : "bg-page ring-1 ring-line"}`}
          >
            {text(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Kind, venue, source, split, tags and notes of a test photo (upload and edit).
export function MetaFields({ meta, onChange, withNotes = false }: { meta: Meta; onChange: (m: Meta) => void; withNotes?: boolean }) {
  const set = <K extends keyof Meta>(key: K, value: Meta[K]) => onChange({ ...meta, [key]: value });
  const text = (key: "venue" | "source" | "tags", label: string, placeholder?: string) => (
    <label className="flex flex-col gap-1">
      <span className="label">{label}</span>
      <input value={meta[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} className="input" />
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      <Choice label={s.tests.fields.kind} options={KINDS} value={meta.kind} onChange={(v) => set("kind", v)} text={(v) => s.tests.kind[v]} />
      <div>
        <Choice label={s.tests.fields.split} options={SPLITS} value={meta.split} onChange={(v) => set("split", v)} text={(v) => s.tests.split[v]} />
        <p className="mt-1 text-xs text-muted">{s.tests.splitHelp}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        {text("venue", s.tests.fields.venue, s.tests.fields.venuePlaceholder)}
        {text("source", s.tests.fields.source, s.tests.fields.sourcePlaceholder)}
      </div>
      {text("tags", s.tests.fields.tags)}
      {withNotes && (
        <label className="flex flex-col gap-1">
          <span className="label">{s.tests.fields.notes}</span>
          <textarea value={meta.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="input h-auto py-3" />
        </label>
      )}
    </div>
  );
}
