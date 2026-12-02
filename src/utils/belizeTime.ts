import type {JobDeadlineStatus} from '../types/job';

export const BELIZE_TIME_ZONE = 'America/Belize';
const MS_PER_DAY = 86_400_000;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns today's calendar date strictly in America/Belize (UTC-6) formatted as YYYY-MM-DD.
 * Prevents jobs closing today in Belize from expiring early at 18:00 local time due to UTC rollover.
 */
export function getBelizeTodayDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BELIZE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    // Deterministic UTC-6 fallback if Intl parts are unexpectedly unavailable
    const belizeMs = now.getTime() - 6 * 60 * 60 * 1000;
    const belizeDate = new Date(belizeMs);
    const y = belizeDate.getUTCFullYear();
    const m = String(belizeDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(belizeDate.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return `${year}-${month}-${day}`;
}

/**
 * Formats the current Belize date & time for dashboard reference.
 */
export function getBelizeDateTimeDisplay(now: Date = new Date()): string {
  const datePart = new Intl.DateTimeFormat('en-US', {
    timeZone: BELIZE_TIME_ZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: BELIZE_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  return `${datePart} · ${timePart} CST`;
}

/**
 * Parses a strict YYYY-MM-DD string into an integer UTC day index.
 * Returns null if the string is malformed or represents a non-existent calendar date.
 */
export function parseIsoDateToDayIndex(dateStr: string): number | null {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(utcMs / MS_PER_DAY);
}

/**
 * Returns true if the job deadline (YYYY-MM-DD) is today or later in America/Belize.
 * Strictly filters out any job whose deadline is before today's Belize date.
 */
export function isJobActiveInBelize(deadline: string, belizeTodayStr: string): boolean {
  const deadlineDay = parseIsoDateToDayIndex(deadline);
  const todayDay = parseIsoDateToDayIndex(belizeTodayStr);

  if (deadlineDay === null || todayDay === null) {
    return false;
  }

  return deadlineDay >= todayDay;
}

/**
 * Computes the semantic countdown badge state for a job deadline relative to Belize today.
 */
export function getDeadlineCountdown(
  deadline: string,
  belizeTodayStr: string
): JobDeadlineStatus {
  const deadlineDay = parseIsoDateToDayIndex(deadline);
  const todayDay = parseIsoDateToDayIndex(belizeTodayStr);

  if (deadlineDay === null || todayDay === null) {
    return {
      daysRemaining: -1,
      label: 'Invalid Date',
      urgency: 'critical',
      isExpired: true,
    };
  }

  const diff = deadlineDay - todayDay;

  if (diff < 0) {
    return {
      daysRemaining: diff,
      label: 'Closed',
      urgency: 'critical',
      isExpired: true,
    };
  }

  if (diff === 0) {
    return {
      daysRemaining: 0,
      label: 'Closes Today',
      urgency: 'critical',
      isExpired: false,
    };
  }

  if (diff <= 3) {
    return {
      daysRemaining: diff,
      label: diff === 1 ? 'Closes in 1 day' : `Closes in ${diff} days`,
      urgency: 'warning',
      isExpired: false,
    };
  }

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(new Date(deadlineDay * MS_PER_DAY));

  return {
    daysRemaining: diff,
    label: `Closes ${formattedDate}`,
    urgency: 'normal',
    isExpired: false,
  };
}

/**
 * Adds a signed number of days to an ISO YYYY-MM-DD date string.
 */
export function addDaysToIsoDate(isoDate: string, offsetDays: number): string {
  const baseDay = parseIsoDateToDayIndex(isoDate);
  if (baseDay === null) return isoDate;
  const target = new Date((baseDay + offsetDays) * MS_PER_DAY);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
