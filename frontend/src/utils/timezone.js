// frontend/src/utils/timezone.js

/**
 * Convert UTC timestamp to user's local timezone
 * @param {string|Date} utcTimestamp
 * @returns {Date}
 */
export function utcToLocal(utcTimestamp) {
  return new Date(utcTimestamp);
}

/**
 * Format a timestamp for display in user's local timezone
 * @param {string|Date} timestamp
 * @param {object} options - Intl.DateTimeFormat options
 * @returns {string}
 */
export function formatLocalTime(timestamp, options = {}) {
  if (!timestamp) return 'Never';
  
  const date = new Date(timestamp);
  const defaultOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  };
  
  return new Intl.DateTimeFormat('en-US', defaultOptions).format(date);
}

/**
 * Format a timestamp as a relative time (e.g., "2 hours ago")
 * @param {string|Date} timestamp
 * @returns {string}
 */
export function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Never';
  
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  
  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin} minute${diffMin !== 1 ? 's' : ''} ago`;
  if (diffHr < 24) return `${diffHr} hour${diffHr !== 1 ? 's' : ''} ago`;
  if (diffDay < 7) return `${diffDay} day${diffDay !== 1 ? 's' : ''} ago`;
  
  return formatLocalTime(timestamp, { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * Get user's timezone (IANA format)
 * @returns {string}
 */
export function getUserTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
