export function JobCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-800/90" />
          <div className="h-4 w-32 animate-pulse rounded bg-slate-800/90" />
        </div>
        <div className="h-6 w-24 animate-pulse rounded-md bg-slate-800/90" />
      </div>

      <div className="mt-4 h-6 w-4/5 animate-pulse rounded bg-slate-800/90" />

      <div className="mt-3 flex items-center gap-2">
        <div className="h-6 w-36 animate-pulse rounded-md bg-slate-800/70" />
        <div className="h-6 w-24 animate-pulse rounded-md bg-slate-800/70" />
      </div>

      <div className="mt-5 space-y-2.5 flex-1">
        <div className="h-3.5 w-full animate-pulse rounded bg-slate-800/70" />
        <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-800/70" />
        <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-800/70" />
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4">
        <div className="h-4 w-24 animate-pulse rounded bg-slate-800/90" />
        <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-800/90" />
      </div>
    </div>
  );
}
