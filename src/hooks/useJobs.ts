import {useCallback, useEffect, useState} from 'react';
import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {buildFallbackJobs} from '../data/fallbackJobs';
import type {DataSourceMode, JobListing} from '../types/job';
import {
  getBelizeTodayDateString,
  isJobActiveInBelize,
  parseIsoDateToDayIndex,
} from '../utils/belizeTime';

export interface UseJobsResult {
  jobs: JobListing[];
  expiredFilteredCount: number;
  loading: boolean;
  error: string | null;
  source: DataSourceMode;
  belizeToday: string;
  refetch: () => void;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let cachedReadOnlyClient: SupabaseClient | null = null;

function hasSupabaseConfig(): boolean {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
  const trimmedUrl = SUPABASE_URL.trim();
  const trimmedKey = SUPABASE_ANON_KEY.trim();
  return (
    /^https?:\/\//i.test(trimmedUrl) &&
    trimmedUrl.length > 0 &&
    trimmedKey.length > 0
  );
}

function getReadOnlySupabaseClient(): SupabaseClient | null {
  if (!hasSupabaseConfig()) return null;
  if (!cachedReadOnlyClient) {
    cachedReadOnlyClient = createClient(
      SUPABASE_URL!.trim(),
      SUPABASE_ANON_KEY!.trim(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );
  }
  return cachedReadOnlyClient;
}

function normalizeJobRow(raw: unknown): JobListing | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const id = record.id !== undefined && record.id !== null ? String(record.id) : '';
  const job_title = typeof record.job_title === 'string' ? record.job_title.trim() : '';
  const company = typeof record.company === 'string' ? record.company.trim() : '';
  const location = typeof record.location === 'string' ? record.location.trim() : '';
  const deadline = typeof record.deadline === 'string' ? record.deadline.trim() : '';
  const summary = typeof record.summary === 'string' ? record.summary.trim() : '';
  const apply_url = typeof record.apply_url === 'string' ? record.apply_url.trim() : '';
  const is_remote = Boolean(record.is_remote);
  const created_at =
    typeof record.created_at === 'string' ? record.created_at : undefined;

  if (!id || !job_title || !company || !deadline) {
    return null;
  }

  return {
    id,
    job_title,
    company,
    location: location || (is_remote ? 'Remote' : 'Belize'),
    is_remote,
    deadline,
    summary,
    apply_url,
    created_at,
  };
}

function filterAndSortJobs(
  rawJobs: JobListing[],
  belizeToday: string
): {activeJobs: JobListing[]; expiredFilteredCount: number} {
  const activeJobs: JobListing[] = [];
  let expiredFilteredCount = 0;

  for (const job of rawJobs) {
    if (isJobActiveInBelize(job.deadline, belizeToday)) {
      activeJobs.push(job);
    } else {
      expiredFilteredCount += 1;
    }
  }

  activeJobs.sort((a, b) => {
    const dayA = parseIsoDateToDayIndex(a.deadline) ?? Number.MAX_SAFE_INTEGER;
    const dayB = parseIsoDateToDayIndex(b.deadline) ?? Number.MAX_SAFE_INTEGER;
    if (dayA !== dayB) return dayA - dayB;
    return a.job_title.localeCompare(b.job_title);
  });

  return {activeJobs, expiredFilteredCount};
}

/**
 * Custom read-only hook for fetching active IT/CS jobs.
 * Strictly reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY only.
 * Automatically filters out jobs whose deadline is before today's America/Belize (UTC-6) date.
 */
export function useJobs(): UseJobsResult {
  const [belizeToday, setBelizeToday] = useState<string>(() =>
    getBelizeTodayDateString()
  );
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [expiredFilteredCount, setExpiredFilteredCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<DataSourceMode>(() =>
    hasSupabaseConfig() ? 'supabase' : 'fallback'
  );
  const [fetchNonce, setFetchNonce] = useState<number>(0);

  const refetch = useCallback(() => {
    setBelizeToday(getBelizeTodayDateString());
    setFetchNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let isCancelled = false;
    const currentBelizeToday = getBelizeTodayDateString();
    setBelizeToday(currentBelizeToday);

    async function loadJobs() {
      setLoading(true);
      setError(null);

      const client = getReadOnlySupabaseClient();

      if (!client) {
        // Fallback dataset ONLY when Supabase environment variables are missing
        const fallbackRaw = buildFallbackJobs(currentBelizeToday);
        const {activeJobs, expiredFilteredCount: expiredCount} =
          filterAndSortJobs(fallbackRaw, currentBelizeToday);

        if (!isCancelled) {
          setSource('fallback');
          setJobs(activeJobs);
          setExpiredFilteredCount(expiredCount);
          setLoading(false);
        }
        return;
      }

      try {
        setSource('supabase');

        const {data, error: queryError} = await client
          .from('jobs')
          .select(
            'id, job_title, company, location, is_remote, deadline, summary, apply_url, created_at'
          )
          .gte('deadline', currentBelizeToday)
          .order('deadline', {ascending: true});

        if (queryError) {
          throw new Error(queryError.message || 'Failed to query job listings');
        }

        const normalizedRows: JobListing[] = Array.isArray(data)
          ? data
              .map(normalizeJobRow)
              .filter((item): item is JobListing => item !== null)
          : [];

        const {activeJobs, expiredFilteredCount: expiredCount} =
          filterAndSortJobs(normalizedRows, currentBelizeToday);

        if (!isCancelled) {
          setJobs(activeJobs);
          setExpiredFilteredCount(expiredCount);
          setLoading(false);
        }
      } catch (err) {
        if (!isCancelled) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Unable to connect to the jobs database. Please try again.';
          setError(message);
          setJobs([]);
          setExpiredFilteredCount(0);
          setLoading(false);
        }
      }
    }

    loadJobs();

    return () => {
      isCancelled = true;
    };
  }, [fetchNonce]);

  return {
    jobs,
    expiredFilteredCount,
    loading,
    error,
    source,
    belizeToday,
    refetch,
  };
}
