import {RefreshCw} from 'lucide-react';
import type {JobFilterTab} from '../types/job';

interface TopBarProps {
  activeTab: JobFilterTab;
  onSelectTab: (tab: JobFilterTab) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onRefresh,
  isLoading,
}: TopBarProps) {
  const handleNavFilter = (tab: JobFilterTab) => {
    onSelectTab(tab);
    const el = document.getElementById('listings');
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#060911]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm"
        >
          BelizeIT Jobs
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
        >
          <button
            type="button"
            onClick={() => handleNavFilter('all')}
            className={`whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm ${
              activeTab === 'all' ? 'text-white' : ''
            }`}
          >
            All Active
          </button>
          <button
            type="button"
            onClick={() => handleNavFilter('belize')}
            className={`whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm ${
              activeTab === 'belize' ? 'text-white' : ''
            }`}
          >
            Belize Local
          </button>
          <button
            type="button"
            onClick={() => handleNavFilter('remote')}
            className={`whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-sm ${
              activeTab === 'remote' ? 'text-white' : ''
            }`}
          >
            Remote LATAM
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-150 hover:border-white/[0.18] hover:bg-white/[0.08] disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-sky-400 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isLoading ? 'Refreshing...' : 'Refresh Listings'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
