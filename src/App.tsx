import {useMemo, useState} from 'react';
import {AlertCircle, Briefcase, Clock, GraduationCap, Info, Search, X} from 'lucide-react';
import {JobCard} from './components/JobCard';
import {JobCardSkeleton} from './components/JobCardSkeleton';
import {TopBar} from './components/TopBar';
import {useJobs} from './hooks/useJobs';
import type {ExperienceLevel, JobFilterTab} from './types/job';
import {getBelizeDateTimeDisplay} from './utils/belizeTime';
import {resolveExperienceLevel} from './utils/experienceLevel';

export default function App() {
  const {
    jobs,
    expiredFilteredCount,
    loading,
    error,
    source,
    belizeToday,
    refetch,
  } = useJobs();

  const [activeTab, setActiveTab] = useState<JobFilterTab>('all');
  const [experienceFilter, setExperienceFilter] =
    useState<ExperienceLevel | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fallbackNoticeDismissed, setFallbackNoticeDismissed] =
    useState<boolean>(false);

  const belizeClockDisplay = useMemo(() => getBelizeDateTimeDisplay(), [belizeToday]);

  const counts = useMemo(() => {
    let belizeCount = 0;
    let remoteCount = 0;
    let entryLevelCount = 0;
    let experiencedCount = 0;

    for (const job of jobs) {
      if (job.is_remote) {
        remoteCount += 1;
      } else {
        belizeCount += 1;
      }

      const matchesTab =
        activeTab === 'all' ||
        (activeTab === 'belize' && !job.is_remote) ||
        (activeTab === 'remote' && job.is_remote);

      if (matchesTab) {
        if (resolveExperienceLevel(job) === 'Entry-Level') {
          entryLevelCount += 1;
        } else {
          experiencedCount += 1;
        }
      }
    }

    return {
      all: jobs.length,
      belize: belizeCount,
      remote: remoteCount,
      entryLevel: entryLevelCount,
      experienced: experiencedCount,
    };
  }, [jobs, activeTab]);

  const filteredJobs = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      if (activeTab === 'belize' && job.is_remote) return false;
      if (activeTab === 'remote' && !job.is_remote) return false;

      if (experienceFilter && resolveExperienceLevel(job) !== experienceFilter) {
        return false;
      }

      if (!normalizedQuery) return true;

      return (
        job.job_title.toLowerCase().includes(normalizedQuery) ||
        job.company.toLowerCase().includes(normalizedQuery) ||
        job.summary.toLowerCase().includes(normalizedQuery) ||
        job.location.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [jobs, activeTab, experienceFilter, searchQuery]);

  const toggleExperienceFilter = (level: ExperienceLevel) => {
    setExperienceFilter((prev) => (prev === level ? null : level));
  };

  const handleResetFilters = () => {
    setActiveTab('all');
    setExperienceFilter(null);
    setSearchQuery('');
  };

  return (
    <div
      id="top"
      className="relative min-h-screen overflow-x-clip bg-[#060911] text-slate-100 flex flex-col"
    >
      {/* Subtle Linear-inspired top atmospheric gradient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(56,189,248,0.14),rgba(99,102,241,0.06)_50%,transparent_80%)]"
      />

      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onRefresh={refetch}
        isLoading={loading}
      />

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Hero Overview */}
        <section className="flex flex-col gap-5 border-b border-white/[0.07] pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1
              className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-[2.25rem] lg:leading-[1.15]"
              style={{textWrap: 'balance'}}
            >
              Computer Science &amp; IT Jobs for{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                Belize Graduates
              </span>
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-400">
              Active technical roles across Belize City, Belmopan, and CST-aligned remote
              teams in Latin America and globally. Deadlines expire automatically at
              midnight <span className="font-mono text-slate-300">America/Belize</span>.
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 lg:items-end shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span className="font-mono tabular-nums text-slate-200">
                {belizeClockDisplay}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
              <span className="text-slate-200 font-medium">{counts.all} active roles</span>
              <span aria-hidden="true">·</span>
              <span>{counts.belize} Belize</span>
              <span aria-hidden="true">·</span>
              <span>{counts.remote} Remote</span>
              {expiredFilteredCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{expiredFilteredCount} expired hidden</span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Database Connection Error Banner */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-4 rounded-2xl border border-red-400/30 bg-red-500/10 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-semibold text-red-200">
                  Database Connection Failed
                </h2>
                <p className="mt-0.5 text-xs text-red-300/90">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={refetch}
              className="self-start sm:self-center rounded-lg border border-red-400/40 bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-100 transition-colors hover:bg-red-500/30 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Fallback Mode Informational Notice (only when env vars are missing) */}
        {!loading && !error && source === 'fallback' && !fallbackNoticeDismissed && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-xs text-slate-300 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
              <span>
                Showing curated Belize &amp; LATAM fallback listings because{' '}
                <code className="font-mono text-slate-200">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono text-slate-200">
                  VITE_SUPABASE_ANON_KEY
                </code>{' '}
                are not set.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFallbackNoticeDismissed(true)}
              aria-label="Dismiss fallback notice"
              className="rounded p-1 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Filter Tabs & Instant Search Bar */}
        <section
          id="listings"
          aria-label="Job filters and search"
          className="mt-7 flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Filter jobs by location scope"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 backdrop-blur-md"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all'}
                onClick={() => setActiveTab('all')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activeTab === 'all'
                    ? 'border border-white/[0.12] bg-gradient-to-b from-slate-700/80 to-slate-800/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_3px_rgba(0,0,0,0.4)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <span>All Active</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    activeTab === 'all' ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {counts.all}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'belize'}
                onClick={() => setActiveTab('belize')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activeTab === 'belize'
                    ? 'border border-white/[0.12] bg-gradient-to-b from-slate-700/80 to-slate-800/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_3px_rgba(0,0,0,0.4)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <span>Belize Local</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    activeTab === 'belize' ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {counts.belize}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'remote'}
                onClick={() => setActiveTab('remote')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activeTab === 'remote'
                    ? 'border border-white/[0.12] bg-gradient-to-b from-slate-700/80 to-slate-800/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_3px_rgba(0,0,0,0.4)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <span>Remote LATAM</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    activeTab === 'remote' ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {counts.remote}
                </span>
              </button>
            </div>

            <div
              role="group"
              aria-label="Filter jobs by experience level"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 backdrop-blur-md"
            >
              <button
                type="button"
                aria-pressed={experienceFilter === 'Entry-Level'}
                onClick={() => toggleExperienceFilter('Entry-Level')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  experienceFilter === 'Entry-Level'
                    ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <GraduationCap
                  className={`h-3.5 w-3.5 shrink-0 ${
                    experienceFilter === 'Entry-Level' ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Entry-Level</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    experienceFilter === 'Entry-Level' ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {counts.entryLevel}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={experienceFilter === 'Experienced'}
                onClick={() => toggleExperienceFilter('Experienced')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  experienceFilter === 'Experienced'
                    ? 'border border-indigo-400/35 bg-indigo-500/15 text-indigo-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <Briefcase
                  className={`h-3.5 w-3.5 shrink-0 ${
                    experienceFilter === 'Experienced' ? 'text-indigo-300' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>Experienced</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    experienceFilter === 'Experienced' ? 'text-indigo-300' : 'text-slate-500'
                  }`}
                >
                  {counts.experienced}
                </span>
              </button>
            </div>
          </div>

          <div className="relative w-full xl:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role, company, or skill (Support, Network, Developer, Admin)..."
              aria-label="Search jobs by title, company, or summary"
              className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] py-2.5 pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-sky-400/50 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-sky-400/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>

        {/* Active Results Count Row */}
        {!loading && !error && (
          <div className="mt-5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <p>
              Showing{' '}
              <span className="font-semibold text-slate-200">{filteredJobs.length}</span>{' '}
              {experienceFilter ? `${experienceFilter} ` : ''}
              {filteredJobs.length === 1 ? 'listing' : 'listings'}
              {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
            </p>
            {(activeTab !== 'all' || experienceFilter !== null || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-medium text-sky-400 hover:text-sky-300 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {/* Responsive Job Grid */}
        <section aria-label="Active job listings" className="mt-5 pb-8">
          {loading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({length: 6}).map((_, index) => (
                <JobCardSkeleton key={index} />
              ))}
            </div>
          ) : error ? null : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] px-6 py-16 text-center backdrop-blur-md">
              <Search className="h-8 w-8 text-slate-500" aria-hidden="true" />
              <h2 className="mt-4 font-display text-lg font-semibold text-slate-100">
                No matching active jobs found
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                {jobs.length === 0
                  ? 'All current listings have passed their America/Belize application deadline. Check back soon or refresh listings.'
                  : 'Try broadening your keyword search or clearing the active location or experience filters.'}
              </p>
              <div className="mt-6 flex items-center gap-3">
                {(activeTab !== 'all' || experienceFilter !== null || searchQuery.trim() !== '') && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded-lg bg-gradient-to-b from-sky-400 to-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-all hover:from-sky-300 hover:to-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    Show All Active Jobs
                  </button>
                )}
                <button
                  type="button"
                  onClick={refetch}
                  className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  Refresh Listings
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredJobs.map((job) => (
                <JobCard key={job.id} job={job} belizeToday={belizeToday} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.07] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>BelizeIT Jobs · Curated CS &amp; IT Career Board</span>
          <span className="font-mono tabular-nums">
            Belize Date: {belizeToday} (UTC-6)
          </span>
        </div>
      </footer>
    </div>
  );
}
