import type {ExperienceLevel, JobListing} from '../types/job';

const ENTRY_LEVEL_PATTERN =
  /\b(junior|jr\.?|entry[\s-]?level|intern|internship|trainee|graduate|grad|associate|tier[\s-]?1|helpdesk|apprentice)\b/i;

/**
 * Resolves a job's experience level from its explicit `experience_level` field,
 * or infers it from title/summary when omitted by external database rows.
 */
export function resolveExperienceLevel(job: JobListing): ExperienceLevel {
  if (
    job.experience_level === 'Entry-Level' ||
    job.experience_level === 'Experienced'
  ) {
    return job.experience_level;
  }

  const text = `${job.job_title} ${job.summary}`;
  return ENTRY_LEVEL_PATTERN.test(text) ? 'Entry-Level' : 'Experienced';
}
