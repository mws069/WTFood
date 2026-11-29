"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Expand, Plus, Sparkles, Trash2, X } from "lucide-react";
import { FormMessage } from "@/components/auth-shell";
import { RestrictionIcon } from "@/components/restriction-icon";
import { INGREDIENTS, ingredientByKey } from "@/lib/ingredients";
import { GT_TAGS, violatesFor, type GtStatus, type GtTag } from "@/lib/lab";
import { RESTRICTIONS } from "@/lib/restrictions";
import { s } from "@/lib/strings";
import {
  addItemsToKnowledgeBase,
  deleteTestCase,
  saveGtItems,
  setChecked,
  suggestItems,
  updateTestCase,
  type LabError,
} from "../actions";
import { MetaFields, type Meta } from "../meta-fields";
import { StatusPill } from "../status-pill";

export type GtItem = {
  id: number | null;
  text_zh: string;
  name_en: string;
  ingredient_keys: string[];
  violates: string[];
  tags: GtTag[];
  source: "manual" | "model";
};

type Message = { kind: "error" | "info"; text: string } | null;

const SORTED_INGREDIENTS = [...INGREDIENTS].sort((a, b) => a.label.localeCompare(b.label));
const BY_LABEL = new Map(SORTED_INGREDIENTS.map((i) => [i.label.toLowerCase(), i.key]));
const emptyItem = (): GtItem => ({ id: null, text_zh: "", name_en: "", ingredient_keys: [], violates: [], tags: [], source: "manual" });

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold ${on ? "bg-avoid/12 text-[#c4142a] ring-1 ring-avoid/40" : "bg-page text-muted ring-1 ring-line"}`}
    >
      {children}
    </button>
  );
}

function ItemEditor({ item, index, onChange, onRemove }: { item: GtItem; index: number; onChange: (i: GtItem) => void; onRemove: () => void }) {
  const [adding, setAdding] = useState("");
  const set = <K extends keyof GtItem>(key: K, value: GtItem[K]) => onChange({ ...item, [key]: value });

  // New ingredients add the restrictions they rule out; manual changes stay.
  function setIngredients(keys: string[]) {
    const added = violatesFor(keys).filter((r) => !violatesFor(item.ingredient_keys).includes(r));
    onChange({ ...item, ingredient_keys: keys, violates: [...new Set([...item.violates, ...added])] });
  }
  function addIngredient(value: string) {
    setAdding(value);
    const key = BY_LABEL.get(value.trim().toLowerCase());
    if (key) {
      if (!item.ingredient_keys.includes(key)) setIngredients([...item.ingredient_keys, key]);
      setAdding("");
    }
  }
  const toggle = <T extends string>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <li className="card flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold">
          {index + 1}
          {item.source === "model" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand">
              <Sparkles size={12} /> {s.tests.gt.fromModel}
            </span>
          )}
        </span>
        <button type="button" onClick={onRemove} className="grid size-10 place-items-center rounded-full text-avoid-ink" aria-label={`${s.tests.gt.removeItem} ${index + 1}`}>
          <Trash2 size={18} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
        <label className="flex flex-col gap-1">
          <span className="label">{s.tests.gt.textZh}</span>
          <input value={item.text_zh} onChange={(e) => set("text_zh", e.target.value)} required lang="zh-HK" className="input" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">{s.tests.gt.nameEn}</span>
          <input value={item.name_en} onChange={(e) => set("name_en", e.target.value)} className="input" />
        </label>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="label">{s.tests.gt.ingredients}</span>
        <div className="flex flex-wrap gap-1.5">
          {item.ingredient_keys.map((key) => (
            <span key={key} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-page pl-3 pr-1 text-xs font-semibold ring-1 ring-line">
              {ingredientByKey(key)?.label ?? key}
              <button
                type="button"
                onClick={() => setIngredients(item.ingredient_keys.filter((k) => k !== key))}
                className="grid size-7 place-items-center rounded-full text-muted"
                aria-label={`${s.lab.remove} ${ingredientByKey(key)?.label ?? key}`}
              >
                <X size={14} />
              </button>
            </span>
          ))}
          <input
            value={adding}
            onChange={(e) => addIngredient(e.target.value)}
            list="gt-ingredients"
            placeholder={s.tests.gt.addIngredient}
            aria-label={s.tests.gt.addIngredient}
            className="input h-9 w-48 rounded-full text-xs"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="label">{s.tests.gt.violates}</span>
        <div className="flex flex-wrap gap-1.5">
          {RESTRICTIONS.map((r) => (
            <Chip key={r.key} on={item.violates.includes(r.key)} onClick={() => set("violates", toggle(item.violates, r.key))}>
              <RestrictionIcon restrictionKey={r.key} size="xs" /> {r.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label mr-1">{s.tests.gt.tags}</span>
        {GT_TAGS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={item.tags.includes(t)}
            onClick={() => set("tags", toggle(item.tags, t))}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold ${item.tags.includes(t) ? "bg-ink text-white" : "bg-page text-muted ring-1 ring-line"}`}
          >
            {s.tests.gt.tagLabels[t]}
          </button>
        ))}
      </div>
    </li>
  );
}

export function TestCaseEditor(props: {
  id: number;
  photoUrl: string | null;
  status: GtStatus;
  addedBy: string;
  checkedBy: string | null;
  meta: Meta;
  items: GtItem[];
}) {
  const { id, photoUrl, status, addedBy, checkedBy } = props;
  const router = useRouter();
  const [meta, setMeta] = useState(props.meta);
  const [savedMeta, setSavedMeta] = useState(props.meta);
  const [items, setItems] = useState(props.items);
  const [savedItems, setSavedItems] = useState(props.items);
  const [message, setMessage] = useState<Message>(null);
  const [metaMessage, setMetaMessage] = useState<Message>(null);
  const [confirm, setConfirm] = useState<"delete" | "replace" | null>(null);
  const [pending, startTransition] = useTransition();
  const [suggesting, setSuggesting] = useState(false);

  const dirty = JSON.stringify(items) !== JSON.stringify(savedItems);
  const metaDirty = JSON.stringify(meta) !== JSON.stringify(savedMeta);
  const errorText = (e: LabError) => s.tests.errors[e];

  // The server sends new props after every action (router.refresh); take them over.
  const [seen, setSeen] = useState(props.items);
  if (props.items !== seen) {
    setSeen(props.items);
    setItems(props.items);
    setSavedItems(props.items);
  }

  function saveItems(then?: () => Promise<void>) {
    startTransition(async () => {
      setMessage(null);
      const result = await saveGtItems(id, items);
      if ("error" in result) return setMessage({ kind: "error", text: errorText(result.error) });
      const withIds = items.map((item, n) => ({ ...item, id: result.ids[n] }));
      setItems(withIds);
      setSavedItems(withIds);
      setMessage({ kind: "info", text: s.lab.saved });
      await then?.();
      router.refresh();
    });
  }

  function check(checked: boolean) {
    const run = async () => {
      const result = await setChecked(id, checked);
      if ("error" in result) setMessage({ kind: "error", text: errorText(result.error) });
      else setMessage(null);
    };
    if (dirty) return saveItems(run);
    startTransition(async () => {
      await run();
      router.refresh();
    });
  }

  function suggest() {
    setConfirm(null);
    setSuggesting(true);
    startTransition(async () => {
      setMessage(null);
      const result = await suggestItems(id);
      setSuggesting(false);
      if ("error" in result) return setMessage({ kind: "error", text: errorText(result.error) });
      router.refresh();
    });
  }

  function addToKb() {
    startTransition(async () => {
      const result = await addItemsToKnowledgeBase(id);
      setMessage("error" in result ? { kind: "error", text: errorText(result.error) } : { kind: "info", text: s.tests.gt.addedToKb(result.added) });
    });
  }

  function saveMeta(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateTestCase(id, { ...meta, tags: meta.tags.split(/[,，]/).map((t) => t.trim().replace(/\s+/g, "_")).filter(Boolean) });
      if ("error" in result) return setMetaMessage({ kind: "error", text: errorText(result.error) });
      setSavedMeta(meta);
      setMetaMessage({ kind: "info", text: s.lab.saved });
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Photo stays in view while the answers are entered (desktop). */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto">
        <div className="card flex flex-col gap-2 p-2">
          {photoUrl && (
            <a href={photoUrl} target="_blank" rel="noreferrer" className="relative block overflow-hidden rounded-xl bg-page">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL */}
              <img src={photoUrl} alt={`Test photo #${id}`} className="w-full" />
              <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-xs font-semibold text-white">
                <Expand size={14} /> {s.tests.openPhoto}
              </span>
            </a>
          )}
          <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-muted">
            <span className="font-bold text-ink">#{id}</span>
            <StatusPill status={status} />
            <span>{addedBy}</span>
            {checkedBy && <span>· {checkedBy}</span>}
          </div>
        </div>

        <details className="card">
          <summary className="cursor-pointer font-bold">{s.tests.details}</summary>
          <form onSubmit={saveMeta} className="mt-4 flex flex-col gap-4">
            <MetaFields meta={meta} onChange={setMeta} withNotes />
            {metaMessage && <FormMessage {...metaMessage} />}
            <button type="submit" className="btn-secondary" disabled={pending || !metaDirty}>
              {s.tests.saveDetails}
            </button>
            {confirm === "delete" ? (
              <div className="flex gap-2">
                <button type="button" className="btn-secondary flex-1" onClick={() => setConfirm(null)}>
                  {s.common.cancel}
                </button>
                <button type="button" className="btn-danger flex-1" disabled={pending} onClick={() => startTransition(() => deleteTestCase(id).then(() => {}))}>
                  {s.tests.confirmDeletePhoto}
                </button>
              </div>
            ) : (
              <button type="button" className="min-h-12 rounded-full border border-avoid font-semibold text-avoid-ink" onClick={() => setConfirm("delete")}>
                {s.tests.deletePhoto}
              </button>
            )}
          </form>
        </details>
      </div>

      <section className="flex flex-col gap-3">
        <div>
          <h1 className="text-xl font-extrabold">
            {s.tests.gt.title} · {s.tests.items(items.length)}
          </h1>
          <p className="mt-1 text-sm text-muted">{s.tests.gt.help}</p>
        </div>

        <div className="card flex flex-col gap-2">
          {confirm === "replace" ? (
            <div className="flex flex-wrap gap-2">
              <span className="w-full text-sm font-semibold">{s.tests.gt.suggestReplace}</span>
              <button type="button" className="btn-secondary flex-1" onClick={() => setConfirm(null)}>
                {s.common.cancel}
              </button>
              <button type="button" className="btn-primary flex-1" onClick={suggest}>
                {s.tests.gt.suggest}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn-secondary inline-flex items-center justify-center gap-2"
              disabled={pending}
              onClick={() => (items.length ? setConfirm("replace") : suggest())}
            >
              <Sparkles size={18} /> {suggesting ? s.tests.gt.suggesting : s.tests.gt.suggest}
            </button>
          )}
          <p className="text-xs text-muted">{s.tests.gt.suggestHelp}</p>
        </div>

        <ol className="flex flex-col gap-3">
          {items.map((item, n) => (
            <ItemEditor
              key={item.id ?? `new-${n}`}
              item={item}
              index={n}
              onChange={(changed) => setItems((list) => list.map((x, i) => (i === n ? changed : x)))}
              onRemove={() => setItems((list) => list.filter((_, i) => i !== n))}
            />
          ))}
        </ol>
        <datalist id="gt-ingredients">
          {SORTED_INGREDIENTS.map((i) => (
            <option key={i.key} value={i.label} />
          ))}
        </datalist>

        <button type="button" onClick={() => setItems((list) => [...list, emptyItem()])} className="btn-secondary inline-flex items-center justify-center gap-2 self-start px-5">
          <Plus size={18} /> {s.tests.gt.addItem}
        </button>

        {/* Save bar stays at the bottom while scrolling through long menus. */}
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          {message && <FormMessage {...message} />}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary flex-1 basis-40" disabled={pending || !dirty} onClick={() => saveItems()}>
              {pending && !suggesting ? s.common.working : dirty ? s.tests.gt.save : s.lab.saved}
            </button>
            {status === "checked" ? (
              <button type="button" className="btn-secondary flex-1 basis-40" disabled={pending} onClick={() => check(false)}>
                {s.tests.gt.markUnchecked}
              </button>
            ) : (
              <button type="button" className="btn-secondary flex-1 basis-40" disabled={pending || items.length === 0} onClick={() => check(true)}>
                {s.tests.gt.markChecked}
              </button>
            )}
          </div>
          <p className="text-xs text-muted">{dirty ? s.tests.gt.unsaved : s.tests.gt.checkedNote}</p>
          {props.meta.split === "kb" && status === "checked" && (
            <>
              <button type="button" className="btn-secondary" disabled={pending} onClick={addToKb}>
                {s.tests.gt.addToKb}
              </button>
              <p className="text-xs text-muted">{s.tests.gt.addToKbHelp}</p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
