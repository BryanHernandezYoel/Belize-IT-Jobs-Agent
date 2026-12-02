export function JobCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col rounded-xl border border-slate-800/80 bg-[#111827] p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="h-4 w-36 animate-pulse rounded bg-slate-800" />
        <div className="h-5 w-24 animate-pulse rounded-md bg-slate-800" />
      </div>

      <div className="mt-3 h-6 w-4/5 animate-pulse rounded bg-slate-800" />
      <div className="mt-3 h-6 w-40 animate-pulse rounded-md bg-slate-800/80" />

      <div className="mt-5 space-y-2.5 flex-1">
        <div className="h-3.5 w-full animate-pulse rounded bg-slate-800/80" />
        <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-800/80" />
        <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-800/80" />
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4">
        <div className="h-4 w-24 animate-pulse rounded bg-slate-800" />
        <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800" />
      </div>
    </div>
  );
}
