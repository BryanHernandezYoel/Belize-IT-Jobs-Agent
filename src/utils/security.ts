export interface SanitizedUrlResult {
  isValid: boolean;
  safeUrl: string | null;
  reason: string | null;
}

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const HTTP_SCHEME_PREFIX_REGEX = /^https?:\/\//i;
const MAX_URL_LENGTH = 2048;

/**
 * Strictly validates external job application URLs to prevent XSS
 * (e.g., javascript:, data:, vbscript: URI injection from scraped sources).
 * Only http:// and https:// URLs without embedded credentials are permitted.
 */
export function sanitizeApplyUrl(rawUrl: unknown): SanitizedUrlResult {
  if (typeof rawUrl !== 'string') {
    return {
      isValid: false,
      safeUrl: null,
      reason: 'Missing application URL',
    };
  }

  const trimmed = rawUrl.trim();

  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return {
      isValid: false,
      safeUrl: null,
      reason: 'Invalid URL length',
    };
  }

  if (CONTROL_CHAR_REGEX.test(trimmed)) {
    return {
      isValid: false,
      safeUrl: null,
      reason: 'Blocked control characters in URL',
    };
  }

  if (!HTTP_SCHEME_PREFIX_REGEX.test(trimmed)) {
    return {
      isValid: false,
      safeUrl: null,
      reason: 'Only http:// or https:// links are permitted',
    };
  }

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        isValid: false,
        safeUrl: null,
        reason: 'Unsupported URL protocol',
      };
    }

    if (!parsed.hostname || parsed.username || parsed.password) {
      return {
        isValid: false,
        safeUrl: null,
        reason: 'Invalid hostname or embedded credentials',
      };
    }

    return {
      isValid: true,
      safeUrl: parsed.href,
      reason: null,
    };
  } catch {
    return {
      isValid: false,
      safeUrl: null,
      reason: 'Malformed application URL',
    };
  }
}
