import {
  AlertTriangle,
  CalendarClock,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import type {JobListing} from '../types/job';
import {getDeadlineCountdown} from '../utils/belizeTime';
import {sanitizeApplyUrl} from '../utils/security';

interface JobCardProps {
  job: JobListing;
  belizeToday: string;
}

export function JobCard({job, belizeToday}: JobCardProps) {
  const countdown = getDeadlineCountdown(job.deadline, belizeToday);
  const urlCheck = sanitizeApplyUrl(job.apply_url);

  const badgeStyle =
    countdown.urgency === 'critical'
      ? 'bg-red-500/10 text-red-300 border-red-500/30'
      : countdown.urgency === 'warning'
        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
        : 'bg-slate-800/70 text-slate-300 border-slate-700/80';

  const CountdownIcon =
    countdown.urgency === 'critical'
      ? AlertTriangle
      : countdown.urgency === 'warning'
        ? Clock
        : CalendarClock;

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-800/90 bg-[#111827] p-6 transition-colors duration-150 hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-400 leading-snug">
          {job.company}
        </p>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${badgeStyle}`}
        >
          <CountdownIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{countdown.label}</span>
        </span>
      </div>

      <h3 className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight text-slate-50">
        {job.job_title}
      </h3>

      <div className="mt-3">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-300">
          {job.is_remote ? (
            <Globe className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          ) : (
            <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <span>{job.location}</span>
        </span>
      </div>

      <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-300/90">
        {job.summary}
      </p>

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          Due {job.deadline}
        </span>

        {urlCheck.isValid && urlCheck.safeUrl ? (
          <a
            href={urlCheck.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111827] whitespace-nowrap shrink-0"
          >
            <span>View &amp; Apply</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            title={urlCheck.reason ?? 'Unsafe apply link disabled'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 opacity-80 cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Unsafe Link Blocked</span>
          </button>
        )}
      </div>
    </article>
  );
}
