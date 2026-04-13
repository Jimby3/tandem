import { describe, expect, it } from 'vitest';
import {
formatProposedDate,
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

expect(formatProposedDate(proposedTime, { timeZone: 'UTC' })).toBe('Thu, Jan 1, 12:30 PM');
});
});
