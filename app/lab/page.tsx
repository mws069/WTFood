import Link from "next/link";
import { BarChart3, BookOpen, Camera, ChevronRight, MessageSquareWarning, MonitorPlay, Play, Users } from "lucide-react";
import { IconTile } from "@/components/icon-tile";
import { s } from "@/lib/strings";

export default function LabPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{s.lab.title}</h1>
        <p className="mt-1 text-muted">{s.lab.intro}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/lab/knowledge" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={BookOpen} color="blue" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.knowledgeBase}</span>
            <span className="block text-sm text-muted">{s.lab.knowledgeBaseText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/tests" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={Camera} color="green" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.testCases}</span>
            <span className="block text-sm text-muted">{s.lab.testCasesText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/runs" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={Play} color="purple" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.runs}</span>
            <span className="block text-sm text-muted">{s.lab.runsText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/results" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={BarChart3} color="orange" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.results}</span>
            <span className="block text-sm text-muted">{s.lab.resultsText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/demo" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={MonitorPlay} color="blue" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.demo}</span>
            <span className="block text-sm text-muted">{s.lab.demoText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/study" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={Users} color="teal" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.study}</span>
            <span className="block text-sm text-muted">{s.lab.studyText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
        <Link href="/lab/feedback" className="card flex items-center gap-4 active:scale-[0.99]">
          <IconTile icon={MessageSquareWarning} color="pink" size="lg" />
          <span className="flex-1">
            <span className="block font-bold">{s.lab.feedback}</span>
            <span className="block text-sm text-muted">{s.lab.feedbackText}</span>
          </span>
          <ChevronRight className="text-muted" />
        </Link>
      </div>
    </>
  );
}
