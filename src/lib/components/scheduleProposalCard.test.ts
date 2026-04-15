import { describe, expect, it } from 'vitest';
import {
	formatProposedDate,
	formatProposedTimeForInput,
	getPendingStatusLabel,
	getProposalDirectionLabel
} from './scheduleProposalCard.js';

describe('getProposalDirectionLabel', () => {
it('returns incoming label when proposal is from partner', () => {
expect(getProposalDirectionLabel(true)).toBe('Incoming from partner');
});

it('returns outgoing label when proposal was sent by current user', () => {
expect(getProposalDirectionLabel(false)).toBe('Outgoing from you');
});
});

describe('getPendingStatusLabel', () => {
it('returns pending badge label', () => {
expect(getPendingStatusLabel()).toBe('Pending');
});
});

describe('formatProposedDate', () => {
	it('formats proposed date with weekday, month, day, and time', () => {
const proposedTime = new Date('2026-01-01T12:30:00.000Z');

	expect(formatProposedDate(proposedTime, { timeZone: 'UTC' })).toBe('Thu, Jan 1, 12:30 PM (UTC)');
});
});

describe('formatProposedTimeForInput', () => {
	it('formats a date as YYYY-MM-DDTHH:mm in the given timezone', () => {
		const proposedTime = new Date('2026-06-15T14:30:00.000Z');
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'UTC' })).toBe('2026-06-15T14:30');
	});

	it('handles noon correctly', () => {
		const proposedTime = new Date('2026-01-01T12:00:00.000Z');
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'UTC' })).toBe('2026-01-01T12:00');
	});

	it('formats correctly in a non-UTC timezone', () => {
		const proposedTime = new Date('2026-06-15T14:30:00.000Z');
		// America/New_York is UTC-4 in summer
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'America/New_York' })).toBe('2026-06-15T10:30');
	});

	it('handles midnight (00:00) correctly', () => {
		const proposedTime = new Date('2026-01-01T00:00:00.000Z');
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'UTC' })).toBe('2026-01-01T00:00');
	});
});
