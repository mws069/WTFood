import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/lib/logo";
import { s } from "@/lib/strings";

export const metadata = { title: `${s.explained.title} · ${s.appName}` };

// Public: the 90-second pitch video (linked from the presentation slides).
export default function ExplainedPage() {
  const t = s.explained;
  return (
    <main className="flex flex-col gap-5 px-4 pb-10 pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="flex items-center gap-2 text-lg font-extrabold text-brand">
        <Logo size={28} /> {s.appName}
      </div>
      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-brand">{t.kicker}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{t.headline}</h1>
        <p className="mt-2 text-muted">{t.intro}</p>
      </div>
      <video
        className="aspect-video w-full rounded-2xl bg-ink shadow-sm"
        src="/explained/wtfood-pitch.mp4"
        poster="/explained/poster.jpg"
        controls
        playsInline
        preload="metadata"
      />
      <ol className="flex flex-col gap-2">
        {t.steps.map((step, i) => (
          <li key={step.title} className="card flex items-start gap-3 p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-light text-sm font-extrabold text-brand">{i + 1}</span>
            <span>
              <span className="block font-bold">{step.title}</span>
              <span className="block text-sm text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link href="/" className="btn-primary inline-flex items-center justify-center gap-2">
        {t.open} <ArrowRight size={18} />
      </Link>
      <Link href="/study" className="btn-secondary inline-flex items-center justify-center">
        {t.study}
      </Link>
      <p className="text-center text-xs text-muted">{t.project}</p>
    </main>
  );
}
