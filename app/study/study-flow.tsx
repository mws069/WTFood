"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, ZoomIn } from "lucide-react";
import { FormMessage } from "@/components/auth-shell";
import { VerdictPill } from "@/components/verdict-pill";
import { RestrictionIcon } from "@/components/restriction-icon";
import { s } from "@/lib/strings";
import { BACKGROUNDS, CHOICES, STUDY_TASKS, STUDY_VERSION, type Choice, type StudyAnswers, type StudyTask } from "@/lib/study";
import type { Verdict } from "@/lib/verdict";
import { submitStudy } from "./actions";

type Round = { choices: (Choice | null)[]; confidence: number | null };
const emptyRound = (): Round => ({ choices: [null, null, null, null], confidence: null });
const complete = (r: Round) => r.confidence !== null && r.choices.every((c) => c !== null);

// Steps: intro → (task 1 photo only, task 1 with app, task 2 …) → final → done.
type Step = { kind: "intro" } | { kind: "task"; task: number; withApp: boolean } | { kind: "final" } | { kind: "done" };

const ORDER: Record<Verdict, number> = { avoid: 0, check: 1, ok: 2 };

function Scale({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">{label}</legend>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={`min-h-12 rounded-2xl text-lg font-bold ${value === n ? "bg-brand text-white" : "bg-white ring-1 ring-line"}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{s.study.scale[1]}</span>
        <span>{s.study.scale[5]}</span>
      </div>
    </fieldset>
  );
}

function Photo({ task }: { task: StudyTask }) {
  return (
    <a href={task.photo} target="_blank" rel="noreferrer" className="relative block overflow-hidden rounded-2xl bg-white ring-1 ring-line" aria-label={s.study.openPhoto}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static study photo */}
      <img src={task.photo} alt="" className="max-h-[60vh] w-full object-contain" />
      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
        <ZoomIn size={14} /> {s.study.openPhoto}
      </span>
    </a>
  );
}

function AppResult({ task }: { task: StudyTask }) {
  const items = [...task.app].sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict]);
  return (
    <section className="card flex flex-col gap-2">
      <h3 className="font-bold">{s.study.appResult}</h3>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <li key={item.zh} className="flex items-start gap-3 py-2">
            <VerdictPill verdict={item.verdict} size="sm" />
            <span className="min-w-0">
              <span className="block font-semibold">{item.en}</span>
              <span className="block text-sm text-muted">{item.zh}</span>
              {item.reason && <span className="block text-sm">{item.reason}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Options({ task, round, onChange }: { task: StudyTask; round: Round; onChange: (r: Round) => void }) {
  return (
    <fieldset className="card flex flex-col gap-3">
      <legend className="sr-only">{s.study.question}</legend>
      <p className="font-semibold">{s.study.question}</p>
      <p className="-mt-2 text-xs text-muted">{s.study.findOnPhoto}</p>
      {task.options.map((option, n) => (
        <div key={option.zh} className="flex flex-col gap-2 border-t border-line pt-3 first-of-type:border-0 first-of-type:pt-0">
          <span className="text-xl font-bold" lang="zh-Hant">
            {option.zh}
          </span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={option.zh}>
            {CHOICES.map((choice) => (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={round.choices[n] === choice}
                onClick={() => onChange({ ...round, choices: round.choices.map((c, i) => (i === n ? choice : c)) })}
                className={`min-h-12 rounded-2xl px-2 text-sm font-semibold ${round.choices[n] === choice ? "bg-ink text-white" : "bg-page ring-1 ring-line"}`}
              >
                {s.study.choices[choice]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

export function StudyFlow() {
  const [step, setStep] = useState<Step>({ kind: "intro" });
  const [consent, setConsent] = useState(false);
  // A box ticked before the page finished loading (slow phones) is taken over.
  const consentBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (consentBox.current?.checked) setConsent(true);
  }, []);
  const [rounds, setRounds] = useState(() => STUDY_TASKS.map(() => ({ before: emptyRound(), after: emptyRound() })));
  const [understand, setUnderstand] = useState<number | null>(null);
  const [wouldUse, setWouldUse] = useState<number | null>(null);
  const [background, setBackground] = useState<(typeof BACKGROUNDS)[number] | null>(null);
  const [ownRestriction, setOwnRestriction] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const go = (next: Step) => {
    setError(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  if (step.kind === "intro") {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{s.study.title}</h1>
          <p className="mt-1 text-muted">{s.study.intro}</p>
        </div>
        <ol className="card flex list-decimal flex-col gap-2 pl-9 text-sm">
          {s.study.how.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <p className="text-sm text-muted">{s.study.privacy}</p>
        <label className="card flex items-start gap-3 text-sm font-medium">
          <input ref={consentBox} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand" />
          {s.study.consent}
        </label>
        <button type="button" className="btn-primary" disabled={!consent} onClick={() => go({ kind: "task", task: 0, withApp: false })}>
          {s.study.start}
        </button>
      </div>
    );
  }

  if (step.kind === "task") {
    const task = STUDY_TASKS[step.task];
    const key = step.withApp ? "after" : "before";
    const round = rounds[step.task][key];
    const setRound = (r: Round) => setRounds((all) => all.map((x, i) => (i === step.task ? { ...x, [key]: r } : x)));
    const next = (): Step =>
      !step.withApp ? { ...step, withApp: true } : step.task + 1 < STUDY_TASKS.length ? { kind: "task", task: step.task + 1, withApp: false } : { kind: "final" };
    return (
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-semibold text-brand">
            {s.study.task(step.task + 1, STUDY_TASKS.length)} · {step.withApp ? s.study.withApp : s.study.withoutApp}
          </p>
          <h2 className="mt-1 flex items-start gap-2 text-xl font-extrabold">
            <RestrictionIcon restrictionKey={task.restriction} size="md" />
            <span>{task.scenario}</span>
          </h2>
        </div>
        <Photo task={task} />
        {step.withApp && <AppResult task={task} />}
        <Options task={task} round={round} onChange={setRound} />
        <div className="card">
          <Scale label={s.study.confidence} value={round.confidence} onChange={(v) => setRound({ ...round, confidence: v })} />
        </div>
        {error && <FormMessage kind="error" text={error} />}
        <button
          type="button"
          className="btn-primary"
          onClick={() => (complete(round) ? go(next()) : setError(s.study.answerAll))}
        >
          {step.withApp ? s.study.next : s.study.toApp}
        </button>
      </div>
    );
  }

  if (step.kind === "final") {
    async function send() {
      if (understand === null || wouldUse === null) return setError(s.study.answerAll);
      setSending(true);
      setError(null);
      const answers: StudyAnswers = {
        version: STUDY_VERSION,
        tasks: STUDY_TASKS.map((t, i) => ({
          id: t.id,
          before: { choices: rounds[i].before.choices as Choice[], confidence: rounds[i].before.confidence! },
          after: { choices: rounds[i].after.choices as Choice[], confidence: rounds[i].after.confidence! },
        })),
        understand,
        wouldUse,
        background,
        ownRestriction,
        comment: comment.trim(),
      };
      const { ok } = await submitStudy(consent, answers).catch(() => ({ ok: false }));
      setSending(false);
      if (ok) go({ kind: "done" });
      else setError(s.study.error);
    }
    const pill = (active: boolean) => `min-h-12 rounded-2xl px-3 text-sm font-semibold ${active ? "bg-ink text-white" : "bg-white ring-1 ring-line"}`;
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-xl font-extrabold">{s.study.final}</h2>
        <div className="card flex flex-col gap-5">
          <Scale label={s.study.understand} value={understand} onChange={setUnderstand} />
          <Scale label={s.study.wouldUse} value={wouldUse} onChange={setWouldUse} />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{s.study.background}</legend>
            <div className="grid grid-cols-2 gap-2">
              {BACKGROUNDS.map((b) => (
                <button key={b} type="button" aria-pressed={background === b} onClick={() => setBackground(background === b ? null : b)} className={pill(background === b)}>
                  {s.study.backgrounds[b]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{s.study.ownRestriction}</legend>
            <div className="grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={ownRestriction === v} onClick={() => setOwnRestriction(ownRestriction === v ? null : v)} className={pill(ownRestriction === v)}>
                  {v ? s.study.yes : s.study.no}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">{s.study.comment}</span>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} className="input h-auto py-3" />
          </label>
        </div>
        {error && <FormMessage kind="error" text={error} />}
        <button type="button" className="btn-primary" disabled={sending} onClick={send}>
          {sending ? s.study.sending : s.study.submit}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">{s.study.thanks}</h1>
      <p className="text-muted">{s.study.thanksText}</p>
      {STUDY_TASKS.map((task, i) => (
        <section key={task.id} className="card flex flex-col gap-2">
          <h2 className="font-bold">
            {s.study.task(i + 1, STUDY_TASKS.length)} · {task.scenario}
          </h2>
          <ul className="flex flex-col gap-1">
            {task.options.map((o) => (
              <li key={o.zh} className="flex items-center gap-2">
                {o.unsafe ? <CircleX size={18} className="shrink-0 text-avoid-ink" /> : <CircleCheck size={18} className="shrink-0 text-ok-ink" />}
                <span lang="zh-Hant" className="font-semibold">
                  {o.zh}
                </span>
                <span className="text-sm text-muted">· {o.unsafe ? s.study.unsafe : s.study.safe}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
