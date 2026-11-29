// Grey placeholder blocks while a page loads (route-level loading.tsx).
// padded={false}: inside layouts that already add padding (the Lab).
export function SkeletonPage({ rows = 5, padded = true }: { rows?: number; padded?: boolean }) {
  return (
    <div className={`flex animate-pulse flex-col gap-4 ${padded ? "px-4 pt-[calc(1.5rem+env(safe-area-inset-top))]" : ""}`} aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 rounded-full bg-line" />
      <div className="h-4 w-72 max-w-full rounded-full bg-line/70" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-20 rounded-2xl bg-white" />
      ))}
    </div>
  );
}
