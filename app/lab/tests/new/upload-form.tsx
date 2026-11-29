"use client";

import Link from "next/link";
import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { FormMessage } from "@/components/auth-shell";
import { sha256Hex, type Split } from "@/lib/lab";
import { resizeImage } from "@/lib/resize-image";
import type { Kind } from "@/lib/scan-schema";
import { s } from "@/lib/strings";
import { createClient } from "@/lib/supabase/client";
import { createTestCase } from "../actions";
import { MetaFields, type Meta } from "../meta-fields";

type FileState = { name: string; status: keyof typeof s.tests.fileStatus; id?: number };

export function UploadForm() {
  const [files, setFiles] = useState<File[]>([]);
  const [meta, setMeta] = useState<Meta>({ kind: "menu" as Kind, venue: "", source: "", split: "test" as Split, tags: "", notes: "" });
  const [states, setStates] = useState<FileState[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = states.filter((f) => f.status !== "waiting" && f.status !== "working").length;

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    const initial: FileState[] = files.map((f) => ({ name: f.name, status: "waiting" }));
    setStates(initial);
    const update = (n: number, patch: Partial<FileState>) => setStates((list) => list.map((f, i) => (i === n ? { ...f, ...patch } : f)));
    const supabase = createClient();

    // One after the other: keeps memory low on phones.
    for (const [n, file] of files.entries()) {
      update(n, { status: "working" });
      try {
        // Re-encoding on a canvas removes EXIF data (GPS, camera, time).
        const photo = await resizeImage(file, 2000, 0.85);
        const hash = await sha256Hex(await photo.arrayBuffer());
        const path = `${hash}.jpg`;
        const { error: storageError } = await supabase.storage.from("lab-photos").upload(path, photo, { contentType: "image/jpeg" });
        // Already in Storage: fine if its row is missing (an earlier upload broke off).
        if (storageError && !/exists|duplicate/i.test(storageError.message)) throw storageError;
        const result = await createTestCase({
          ...meta,
          tags: meta.tags.split(/[,，]/).map((t) => t.trim().replace(/\s+/g, "_")).filter(Boolean),
          photo_path: path,
          photo_sha256: hash,
        });
        if ("error" in result) {
          if (result.error === "invalid") setError(s.tests.errors.invalid);
          update(n, { status: result.error === "duplicate" ? "duplicate" : "failed" });
        } else update(n, { status: "done", id: result.id });
      } catch (err) {
        console.error(err);
        update(n, { status: "failed" });
      }
    }
    setBusy(false);
    setFiles([]);
  }

  return (
    <form onSubmit={upload} className="grid gap-4 lg:grid-cols-[1fr_22rem] [&>*]:min-w-0">
      <div className="card flex flex-col gap-4">
        <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-page p-4 text-center">
          <ImagePlus className="text-brand" size={32} />
          <span className="font-semibold">{files.length ? `${files.length} × ${s.tests.fields.photos}` : s.tests.fields.photos}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              setFiles(Array.from(e.target.files ?? []));
              setStates([]);
            }}
          />
        </label>
        <MetaFields meta={meta} onChange={setMeta} />
      </div>

      <aside className="flex flex-col gap-3">
        <div className="card flex flex-col gap-3">
          {error && <FormMessage kind="error" text={error} />}
          <button type="submit" className="btn-primary" disabled={busy || files.length === 0}>
            {busy ? s.tests.uploading(done, states.length) : s.tests.upload}
          </button>
        </div>
        {states.length > 0 && (
          <ul className="card flex flex-col gap-1.5 text-sm">
            {states.map((f, n) => (
              <li key={n} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">{f.name}</span>
                {f.id ? (
                  <Link href={`/lab/tests/${f.id}`} className="shrink-0 font-semibold text-brand">
                    #{f.id} {s.tests.fileStatus[f.status]}
                  </Link>
                ) : (
                  <span className={`shrink-0 font-semibold ${f.status === "failed" ? "text-avoid-ink" : "text-muted"}`}>{s.tests.fileStatus[f.status]}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </aside>
    </form>
  );
}
