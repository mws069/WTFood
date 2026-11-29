import { ratio, type Ratio } from "@/lib/lab-metrics";
import { s } from "@/lib/strings";

export function pct(r: Ratio | number | null) {
  const value = r === null || typeof r === "number" ? r : ratio(r);
  return value === null ? s.dashboard.notApplicable : `${(value * 100).toFixed(1)} %`;
}

export function secs(ms: number | null) {
  return ms === null ? s.dashboard.notApplicable : `${(ms / 1000).toFixed(1)} s`;
}

export function usd(value: number | null) {
  return value === null ? s.dashboard.notApplicable : `$${value.toFixed(value < 0.1 ? 4 : 2)}`;
}
