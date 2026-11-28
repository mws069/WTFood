import { CircleCheck, CircleDashed, PencilLine } from "lucide-react";
import type { GtStatus } from "@/lib/lab";
import { s } from "@/lib/strings";

const STYLE: Record<GtStatus, { className: string; Icon: typeof CircleCheck }> = {
  empty: { className: "bg-page text-muted ring-1 ring-line", Icon: CircleDashed },
  suggested: { className: "bg-check/15 text-[#b35c00]", Icon: PencilLine },
  checked: { className: "bg-ok/12 text-[#007a55]", Icon: CircleCheck },
};

// Icon + word + colour, like the verdict pills.
export function StatusPill({ status }: { status: GtStatus }) {
  const { className, Icon } = STYLE[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${className}`}>
      <Icon size={14} strokeWidth={2.5} /> {s.tests.status[status]}
    </span>
  );
}
