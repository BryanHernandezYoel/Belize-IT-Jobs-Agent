export type ExperienceLevel = 'Entry-Level' | 'Experienced';

export interface JobListing {
  id: string;
  job_title: string;
  company: string;
  location: string;
  is_remote: boolean;
  deadline: string; // YYYY-MM-DD in America/Belize local calendar date
  summary: string;
  apply_url: string;
  created_at?: string;
  experience_level?: ExperienceLevel;
}

export type JobFilterTab = 'all' | 'belize' | 'remote';

export type DeadlineUrgency = 'critical' | 'warning' | 'normal';

export interface JobDeadlineStatus {
  daysRemaining: number;
  label: string;
  urgency: DeadlineUrgency;
  isExpired: boolean;
}

export type DataSourceMode = 'supabase' | 'fallback';
