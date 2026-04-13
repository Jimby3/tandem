import { describe, expect, it } from 'vitest';
import { formatCountdown, formatScheduleDate } from './countdown.js';

describe('formatCountdown', () => {
	it('returns Now! when target time is now or in the past', () => {
		const now = new Date('2026-01-01T12:00:00.000Z');

		expect(formatCountdown(new Date('2026-01-01T12:00:00.000Z'), now)).toBe('Now!');
		expect(formatCountdown(new Date('2026-01-01T11:59:00.000Z'), now)).toBe('Now!');
	});

	it('formats day-scale countdowns as Xd Yh', () => {
		const now = new Date('2026-01-01T00:00:00.000Z');
		const target = new Date('2026-01-03T05:45:00.000Z');

		expect(formatCountdown(target, now)).toBe('2d 5h');
	});

	it('formats hour-scale countdowns as Xh Ym', () => {
		const now = new Date('2026-01-01T00:00:00.000Z');
		const target = new Date('2026-01-01T05:40:00.000Z');

		expect(formatCountdown(target, now)).toBe('5h 40m');
	});

	it('formats minute-scale countdowns as Xm', () => {
		const now = new Date('2026-01-01T00:00:00.000Z');
		const target = new Date('2026-01-01T00:42:00.000Z');

		expect(formatCountdown(target, now)).toBe('42m');
	});

	it('rounds sub-minute countdowns up to 1m', () => {
		const now = new Date('2026-01-01T00:00:00.000Z');
		const target = new Date('2026-01-01T00:00:20.000Z');

		expect(formatCountdown(target, now)).toBe('1m');
	});
});

describe('formatScheduleDate', () => {
	it('formats schedule date with weekday, month, day and time', () => {
		const scheduleTime = new Date('2026-01-01T12:30:00.000Z');

		expect(formatScheduleDate(scheduleTime, { timeZone: 'UTC' })).toBe('Thu, Jan 1, 12:30 PM');
	});
});
