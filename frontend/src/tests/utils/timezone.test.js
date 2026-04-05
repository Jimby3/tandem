import { describe, test, expect } from 'vitest';
import {
  utcToLocal,
  parseApiTimestamp,
  formatLocalTime,
  formatRelativeTime,
  getUserTimezone,
} from '../../utils/timezone';

describe('timezone utilities', () => {
  describe('utcToLocal', () => {
    test('converts UTC timestamp to Date object', () => {
      const result = utcToLocal('2026-04-01T00:00:00Z');
      expect(result).toBeInstanceOf(Date);
      expect(result.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    });

    test('handles Date object input', () => {
      const input = new Date('2026-04-01T00:00:00Z');
      const result = utcToLocal(input);
      expect(result).toBeInstanceOf(Date);
      expect(result.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    });
  });

  describe('parseApiTimestamp', () => {
    test('treats timestamps without timezone suffix as UTC', () => {
      const result = parseApiTimestamp('2026-04-01T00:00:00');
      expect(result.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    });

    test('keeps explicit timezone offsets', () => {
      const result = parseApiTimestamp('2026-04-01T00:00:00-06:00');
      expect(result.toISOString()).toBe('2026-04-01T06:00:00.000Z');
    });
  });

  describe('formatLocalTime', () => {
    test('formats timestamp in user locale', () => {
      const result = formatLocalTime('2026-04-01T00:00:00Z');
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    test('returns Never for null timestamp', () => {
      expect(formatLocalTime(null)).toBe('Never');
    });

    test('accepts custom format options', () => {
      const result = formatLocalTime('2026-04-01T00:00:00Z', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      expect(typeof result).toBe('string');
      expect(result).toMatch(/\d/);
    });
  });

  describe('formatRelativeTime', () => {
    test('returns Just now for recent timestamps', () => {
      const nowMinus30s = new Date(Date.now() - 30 * 1000).toISOString();
      expect(formatRelativeTime(nowMinus30s)).toBe('Just now');
    });

    test('returns X minutes ago for recent timestamps', () => {
      const nowMinus5m = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      expect(formatRelativeTime(nowMinus5m)).toBe('5 minutes ago');
    });

    test('returns X hours ago for same-day timestamps', () => {
      const nowMinus3h = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
      expect(formatRelativeTime(nowMinus3h)).toBe('3 hours ago');
    });

    test('returns X days ago for recent timestamps', () => {
      const nowMinus2d = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
      expect(formatRelativeTime(nowMinus2d)).toBe('2 days ago');
    });

    test('returns formatted date for old timestamps', () => {
      const nowMinus10d = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(nowMinus10d);
      expect(typeof result).toBe('string');
      expect(result).not.toContain('ago');
    });

    test('handles singular vs plural correctly', () => {
      const oneMinute = new Date(Date.now() - 60 * 1000).toISOString();
      const twoMinutes = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      expect(formatRelativeTime(oneMinute)).toBe('1 minute ago');
      expect(formatRelativeTime(twoMinutes)).toBe('2 minutes ago');
    });

    test('returns Never for null timestamp', () => {
      expect(formatRelativeTime(null)).toBe('Never');
    });
  });

  describe('getUserTimezone', () => {
    test('returns IANA timezone string', () => {
      const tz = getUserTimezone();
      expect(typeof tz).toBe('string');
      expect(tz.length).toBeGreaterThan(0);
    });
  });
});
