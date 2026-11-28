// Imports a folder of photos into the Lab as test cases, optionally with a
// model suggestion for the correct answers (to be checked in the Lab).
// Every photo is re-encoded with ffmpeg first: at most 2000 px, all metadata
// (EXIF, GPS) removed. The same photo is never added twice (SHA-256).
// About 70 % of the photos go to the test set, the rest to "knowledge base
// only", decided by the photo's hash (stable when run again).
//
// Safe to run again: photos already there are skipped, answers only added where none exist.
// Usage: npm run lab:import -- <folder> --as <team username> [--source "..."] [--skip a.jpg,b.jpg] [--suggest] [--dry-run]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { sha256Hex, splitFor } from "../lib/lab.ts";
import { suggestGroundTruth } from "../lib/lab-suggest.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    as: { type: "string" },
    source: { type: "string", default: "Team photo collection" },
    skip: { type: "string", default: "" },
    suggest: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
  },
});
const folder = positionals[0];
if (!folder || !values.as) throw new Error("Usage: npm run lab:import -- <folder> --as <team username> [--suggest]");
const skip = new Set(values.skip.split(",").map((f) => f.trim()).filter(Boolean));

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

const { data: found } = await db.from("profiles").select("id, role").eq("username", values.as).single();
if (!found || found.role !== "team") throw new Error(`${values.as} is not a team member`);
const owner = found;

const files = readdirSync(folder)
  .filter((f) => /\.(jpe?g|png|heic|webp)$/i.test(f) && !skip.has(f))
  .sort();
const work = mkdtempSync(join(tmpdir(), "lab-import-"));
const counts = { added: 0, existing: 0, test: 0, kb: 0, suggested: 0, failed: 0 };

// A few photos at a time: one suggestion takes 1–3 minutes.
async function importFile(file: string, n: number) {
    const out = join(work, `photo-${n}.jpg`);
    execFileSync("ffmpeg", [
      "-loglevel", "error", "-y", "-i", join(folder, file),
      "-vf", "scale='min(2000,iw)':'min(2000,ih)':force_original_aspect_ratio=decrease",
      "-map_metadata", "-1", "-q:v", "3", out,
    ]);
    const bytes = readFileSync(out);
    const hash = await sha256Hex(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const split = splitFor(hash);
    const tags = /^screenshot/i.test(file) ? ["screenshot"] : ["photo"];

    const { data: existing } = await db.from("test_cases").select("id, gt_status").eq("photo_sha256", hash).maybeSingle();
    let id = existing?.id as number | undefined;
    if (existing) counts.existing++;
    else if (values["dry-run"]) {
      console.log(`would add ${file} → ${split}`);
      counts[split]++;
      return;
    } else {
      const path = `${hash}.jpg`;
      const upload = await db.storage.from("lab-photos").upload(path, bytes, { contentType: "image/jpeg", upsert: true });
      if (upload.error) throw new Error(`${file}: ${upload.error.message}`);
      const { data, error } = await db
        .from("test_cases")
        .insert({ photo_path: path, photo_sha256: hash, kind: "menu", source: values.source, split, tags, notes: `Imported from ${file}`, created_by: owner.id })
        .select("id")
        .single();
      if (error) throw new Error(`${file}: ${error.message}`);
      id = data.id;
      counts.added++;
    }
    counts[split]++;

    // Only photos without answers yet; never overwrites anything entered by hand.
    if (values.suggest && id && (!existing || existing.gt_status === "empty")) {
      try {
        const items = await suggestGroundTruth(new Blob([bytes], { type: "image/jpeg" }));
        const rows = items.map((item, position) => ({ ...item, position, test_case_id: id, source: "model", created_by: owner.id }));
        if (rows.length) {
          const { error } = await db.from("gt_items").insert(rows);
          if (error) throw error;
          await db.from("test_cases").update({ gt_status: "suggested" }).eq("id", id);
        }
        counts.suggested++;
        console.log(`#${id} ${file}: ${split}, ${rows.length} items suggested`);
      } catch (e) {
        counts.failed++;
        console.error(`#${id} ${file}: suggestion failed`, e instanceof Error ? e.message : e);
      }
    } else console.log(`#${id} ${file}: ${split}${existing ? " (already there)" : ""}`);
}

try {
  const queue = files.map((file, n) => [file, n] as const);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await importFile(...next);
    }),
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(counts);
