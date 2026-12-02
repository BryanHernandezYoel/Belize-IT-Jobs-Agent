import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarClock,
  Clock,
  Globe,
  GraduationCap,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import type {JobListing} from '../types/job';
import {getDeadlineCountdown} from '../utils/belizeTime';
import {resolveExperienceLevel} from '../utils/experienceLevel';
import {sanitizeApplyUrl} from '../utils/security';

interface JobCardProps {
  job: JobListing;
  belizeToday: string;
}

function getCompanyInitials(company: string): string {
  const words = company
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'IT';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function JobCard({job, belizeToday}: JobCardProps) {
  const countdown = getDeadlineCountdown(job.deadline, belizeToday);
  const urlCheck = sanitizeApplyUrl(job.apply_url);
  const initials = getCompanyInitials(job.company);
  const experienceLevel = resolveExperienceLevel(job);
  const isEntryLevel = experienceLevel === 'Entry-Level';

  const badgeStyle =
    countdown.urgency === 'critical'
      ? 'bg-red-500/15 text-red-200 border-red-400/35'
      : countdown.urgency === 'warning'
        ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
        : 'bg-white/[0.04] text-slate-300 border-white/[0.1]';

  const CountdownIcon =
    countdown.urgency === 'critical'
      ? AlertTriangle
      : countdown.urgency === 'warning'
        ? Clock
        : CalendarClock;

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.045] to-white/[0.015] p-6 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_28px_-12px_rgba(0,0,0,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/35 hover:from-white/[0.065] hover:to-white/[0.025] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_18px_38px_-14px_rgba(56,189,248,0.18)]">
      {/* Top Row: Company Identity + Deadline Countdown */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-gradient-to-b from-slate-800 to-slate-900 font-display text-xs font-bold tracking-tight text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            {initials}
          </div>
          <p className="truncate text-sm font-medium text-slate-300">
            {job.company}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium tabular-nums whitespace-nowrap shrink-0 ${badgeStyle}`}
        >
          <CountdownIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{countdown.label}</span>
        </span>
      </div>

      {/* Primary Focal Title */}
      <h3 className="mt-4 font-display text-[1.125rem] font-semibold leading-snug tracking-tight text-white transition-colors duration-150 group-hover:text-sky-200">
        {job.job_title}
      </h3>

      {/* Location, Work Mode & Experience Metadata Badges */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-slate-200">
          {job.is_remote ? (
            <Globe className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          ) : (
            <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <span>{job.location}</span>
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-slate-900/60 px-2 py-1 text-xs text-slate-400">
          <Building2 className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{job.is_remote ? 'Remote' : 'Local / Hybrid'}</span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
            isEntryLevel
              ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
              : 'border-indigo-400/25 bg-indigo-500/10 text-indigo-200'
          }`}
        >
          {isEntryLevel ? (
            <GraduationCap className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
          ) : (
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />
          )}
          <span>{experienceLevel}</span>
        </span>
      </div>

      {/* Two-Sentence Skill Summary */}
      <p className="mt-4 flex-1 text-[13.5px] leading-relaxed text-slate-400">
        {job.summary}
      </p>

      {/* Card Action Footer */}
      <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          Due {job.deadline}
        </span>

        {urlCheck.isValid && urlCheck.safeUrl ? (
          <a
            href={urlCheck.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-sky-400 to-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_-2px_rgba(56,189,248,0.45)] transition-all duration-150 hover:from-sky-300 hover:to-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16] whitespace-nowrap shrink-0"
          >
            <span>View &amp; Apply</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            title={urlCheck.reason ?? 'Unsafe apply link disabled'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-200 opacity-80 cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Unsafe Link Blocked</span>
          </button>
        )}
      </div>
    </article>
  );
}
