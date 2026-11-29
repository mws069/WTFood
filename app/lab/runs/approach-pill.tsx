import type { RunApproach } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";

// One colour per approach, the same in tables and charts. Checked for colour
// blindness; none of them is a verdict colour (green / amber / red).
export const APPROACH_COLORS: Record<RunApproach, string> = { A1: "#6250d6", A2: "#e87ba4", A3: "#2a78d6", lens: "#eda100" };

// Text colour with enough contrast on each fill.
const TEXT: Record<RunApproach, string> = { A1: "#ffffff", A2: "#1f1f1f", A3: "#ffffff", lens: "#1f1f1f" };

export function ApproachPill({ approach }: { approach: RunApproach }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: APPROACH_COLORS[approach], color: TEXT[approach] }}>
      {s.runs.short[approach]}
    </span>
  );
}
