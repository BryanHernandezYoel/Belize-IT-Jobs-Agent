import {useMemo, useState} from 'react';
import {
  AlertCircle,
  Clock,
  Info,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {JobCard} from './components/JobCard';
import {JobCardSkeleton} from './components/JobCardSkeleton';
import {TopBar} from './components/TopBar';
import {useJobs} from './hooks/useJobs';
import type {JobFilterTab} from './types/job';
import {getBelizeDateTimeDisplay} from './utils/belizeTime';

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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fallbackNoticeDismissed, setFallbackNoticeDismissed] =
    useState<boolean>(false);

  const belizeClockDisplay = useMemo(() => getBelizeDateTimeDisplay(), [belizeToday]);

  const counts = useMemo(() => {
    let belizeCount = 0;
    let remoteCount = 0;
    for (const job of jobs) {
      if (job.is_remote) {
        remoteCount += 1;
      } else {
        belizeCount += 1;
      }
    }
    return {
      all: jobs.length,
      belize: belizeCount,
      remote: remoteCount,
    };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return jobs.filter((job) => {
      if (activeTab === 'belize' && job.is_remote) return false;
      if (activeTab === 'remote' && !job.is_remote) return false;

      if (!normalizedQuery) return true;

      return (
        job.job_title.toLowerCase().includes(normalizedQuery) ||
        job.company.toLowerCase().includes(normalizedQuery) ||
        job.summary.toLowerCase().includes(normalizedQuery) ||
        job.location.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [jobs, activeTab, searchQuery]);

  const handleResetFilters = () => {
    setActiveTab('all');
    setSearchQuery('');
  };

  return (
    <div id="top" className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onRefresh={refetch}
        isLoading={loading}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Hero Overview */}
        <section className="flex flex-col gap-6 border-b border-slate-800/80 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1
              className="font-display text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl lg:text-4xl"
              style={{textWrap: 'balance'}}
            >
              Computer Science &amp; IT Jobs for Belize Graduates
            </h1>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-400">
              Active technical roles across Belize City, Belmopan, and CST-aligned remote
              teams in Latin America and globally. Deadlines automatically expire at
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
              <span>{counts.all} active roles</span>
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
            className="mt-6 flex flex-col gap-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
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
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#111827] px-4 py-3 text-xs text-slate-300">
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
              className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Filter Tabs & Search Controls */}
        <section
          id="listings"
          aria-label="Job filters and search"
          className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <div
            role="tablist"
            aria-label="Filter jobs by location scope"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800/90 bg-[#111827] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'all'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <span>All Active Jobs</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeTab === 'all' ? 'text-slate-900' : 'text-slate-400'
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
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'belize'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <span>Belize (Local/Hybrid)</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeTab === 'belize' ? 'text-slate-900' : 'text-slate-400'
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
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                activeTab === 'remote'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <span>Remote (LATAM/Global)</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeTab === 'remote' ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {counts.remote}
              </span>
            </button>
          </div>

          <div className="relative w-full lg:max-w-md">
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
              className="w-full rounded-xl border border-slate-800/90 bg-[#111827] py-2.5 pl-10 pr-10 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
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
              Showing <span className="font-semibold text-slate-200">{filteredJobs.length}</span>{' '}
              {filteredJobs.length === 1 ? 'listing' : 'listings'}
              {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
            </p>
            {(activeTab !== 'all' || searchQuery.trim() !== '') && (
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
        <section aria-label="Active job listings" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({length: 6}).map((_, index) => (
                <JobCardSkeleton key={index} />
              ))}
            </div>
          ) : error ? null : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-[#111827] px-6 py-16 text-center">
              <Search className="h-8 w-8 text-slate-500" aria-hidden="true" />
              <h2 className="mt-4 font-display text-lg font-semibold text-slate-100">
                No matching active jobs found
              </h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                {jobs.length === 0
                  ? 'All current listings have passed their America/Belize application deadline. Check back soon or refresh listings.'
                  : 'Try broadening your keyword search or switching between Belize Local and Remote tabs.'}
              </p>
              <div className="mt-6 flex items-center gap-3">
                {(activeTab !== 'all' || searchQuery.trim() !== '') && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    Show All Active Jobs
                  </button>
                )}
                <button
                  type="button"
                  onClick={refetch}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  Refresh Listings
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredJobs.map((job) => (
                <JobCard key={job.id} job={job} belizeToday={belizeToday} />
              ))}
            </div>
          )}
        </section>

        {/* Architecture & Security Safeguards Footer Section */}
        <section
          id="safeguards"
          aria-label="Timezone and application security safeguards"
          className="mt-16 border-t border-slate-800/80 pt-10"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="font-display">Board Safeguards &amp; Data Integrity</h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                America/Belize (UTC-6) Expiration
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Current calendar dates are computed strictly in{' '}
                <code className="font-mono text-slate-300">America/Belize</code> so
                roles closing today remain open through 23:59 CST instead of expiring
                early at 18:00 local time due to UTC rollover.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Strict Apply-Link Sanitization
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Every external <code className="font-mono text-slate-300">apply_url</code>{' '}
                is parsed and verified to begin with{' '}
                <code className="font-mono text-slate-300">https://</code> or{' '}
                <code className="font-mono text-slate-300">http://</code> before
                rendering, blocking <code className="font-mono text-slate-300">javascript:</code>{' '}
                or malformed URI injections and applying{' '}
                <code className="font-mono text-slate-300">noopener noreferrer</code>.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Read-Only Public Client
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Data fetching is isolated inside{' '}
                <code className="font-mono text-slate-300">useJobs.ts</code> using only
                public anon credentials (<code className="font-mono text-slate-300">VITE_SUPABASE_URL</code>{' '}
                &amp; <code className="font-mono text-slate-300">VITE_SUPABASE_ANON_KEY</code>),
                with zero privileged keys or write mutations in browser code.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6">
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
