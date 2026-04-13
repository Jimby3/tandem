import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DecisionSession } from '$lib/types.js';

const { fetchMock } = vi.hoisted(() => {
	return { fetchMock: vi.fn() };
});

const { createDecisionStore } = await import('./decision.js');

function buildSession(overrides: Partial<DecisionSession> = {}): DecisionSession {
	return {
		id: 21,
		mode: 'activities',
		filters: { effort_level: 'low' },
		status: 'active',
		winner_data: null,
		created_at: new Date('2026-01-01T00:00:00.000Z'),
		items: [
			{
				id: 101,
				session_id: 21,
				mode: 'activities',
				item_id: 42,
				item_data: { title: 'Board Game Night' },
				round: 1,
				votes: 0,
				eliminated: false
			},
			{
				id: 102,
				session_id: 21,
				mode: 'activities',
				item_id: 43,
				item_data: { title: 'Hike' },
				round: 1,
				votes: 0,
				eliminated: false
			}
		],
		...overrides
	};
}

describe('decision store', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('startSession posts mode/filters and stores the returned session', async () => {
		const session = buildSession();
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce(session)
		});
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);

		let current: DecisionSession | null = null;
		const unsubscribe = store.subscribe((value) => {
			current = value;
		});

		await expect(store.startSession('activities', { effort_level: 'low' })).resolves.toEqual(session);
		expect(fetchMock).toHaveBeenCalledWith('/api/decisions', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ mode: 'activities', filters: { effort_level: 'low' } })
		});
		expect(current).toEqual(session);
		unsubscribe();
	});

	it('startSession surfaces API errors', async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 422,
			json: vi.fn().mockResolvedValueOnce({ error: 'At least two items are required' }),
			text: vi.fn().mockResolvedValueOnce('Unprocessable Entity')
		});
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);

		await expect(store.startSession('activities')).rejects.toThrow('At least two items are required');
	});

	it('vote posts item_id and returns API response', async () => {
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce({ ok: true, status: 'active' })
		});
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);

		await expect(store.vote(21, 101)).resolves.toEqual({ ok: true, status: 'active' });
		expect(fetchMock).toHaveBeenCalledWith('/api/decisions/21/vote', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ item_id: 101 })
		});
	});

	it('handleSocketEvent updates store for sessionUpdated and sessionComplete', () => {
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);
		const activeSession = buildSession();
		const completeSession = buildSession({ status: 'complete', winner_data: { title: 'Board Game Night' } });

		let current: DecisionSession | null = null;
		const unsubscribe = store.subscribe((value) => {
			current = value;
		});

		store.handleSocketEvent('decisionSessionUpdated', activeSession);
		expect(current).toEqual(activeSession);

		store.handleSocketEvent('decisionSessionComplete', completeSession);
		expect(current).toEqual(completeSession);
		unsubscribe();
	});

	it('handleSocketEvent merges decisionVoteCast pair updates for the active session only', () => {
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);
		const session = buildSession();
		const nextPair: DecisionSession['items'] = [
			{ ...session.items[0], votes: 1 },
			{
				id: 201,
				session_id: session.id,
				mode: 'activities',
				item_id: 99,
				item_data: { title: 'Picnic' },
				round: 2,
				votes: 0,
				eliminated: false
			}
		];

		let current: DecisionSession | null = null;
		const unsubscribe = store.subscribe((value) => {
			current = value;
		});

		store.handleSocketEvent('decisionSessionUpdated', session);
		store.handleSocketEvent('decisionVoteCast', {
			sessionId: session.id,
			itemId: nextPair[0].id,
			currentPair: nextPair
		});

		const activeSession = current as DecisionSession | null;
		expect(activeSession).not.toBeNull();
		if (!activeSession) {
			throw new Error('Expected decision store to contain an active session');
		}

		expect(
			activeSession.items.find((item: DecisionSession['items'][number]) => item.id === session.items[0].id)
				?.votes
		).toBe(1);
		expect(
			activeSession.items.some((item: DecisionSession['items'][number]) => item.id === 201)
		).toBe(true);

		const stateAfterOwnVote = activeSession;
		store.handleSocketEvent('decisionVoteCast', {
			sessionId: 999,
			itemId: nextPair[0].id,
			currentPair: [{ ...nextPair[0], votes: 2 }]
		});
		expect(current).toEqual(stateAfterOwnVote);
		unsubscribe();
	});

	it('clear resets the store state', async () => {
		const session = buildSession();
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce(session)
		});
		const store = createDecisionStore(fetchMock as unknown as typeof fetch);

		let current: DecisionSession | null = null;
		const unsubscribe = store.subscribe((value) => {
			current = value;
		});

		await store.startSession('activities');
		expect(current).toEqual(session);

		store.clear();
		expect(current).toBeNull();
		unsubscribe();
	});
});
