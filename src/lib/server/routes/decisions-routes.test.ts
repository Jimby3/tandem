import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	createSession: vi.fn(),
	getSession: vi.fn(),
	getCurrentPair: vi.fn(),
	castVote: vi.fn(),
	getMode: vi.fn(),
	emit: vi.fn()
}));

vi.mock('$lib/server/services/decisionEngine.js', () => ({
	createSession: mocks.createSession,
	getSession: mocks.getSession,
	getCurrentPair: mocks.getCurrentPair,
	castVote: mocks.castVote
}));

vi.mock('$lib/server/modes/index.js', () => ({
	getMode: mocks.getMode
}));

vi.mock('$lib/server/socket.js', () => ({
	emit: mocks.emit
}));

const { POST: postDecisionsRoute } = await import('../../../routes/api/decisions/+server.js');
const { GET: getDecisionRoute } = await import('../../../routes/api/decisions/[id]/+server.js');
const { POST: postDecisionVoteRoute } = await import('../../../routes/api/decisions/[id]/vote/+server.js');

beforeEach(() => {
	Object.values(mocks).forEach((mock) => mock.mockReset());
});

function buildPair(sessionId = 11) {
	return [
		{
			id: 101,
			session_id: sessionId,
			mode: 'activities',
			item_id: 7,
			item_data: { title: 'Hike' },
			round: 1,
			votes: 0,
			eliminated: false
		},
		{
			id: 102,
			session_id: sessionId,
			mode: 'activities',
			item_id: 8,
			item_data: { title: 'Cook' },
			round: 1,
			votes: 0,
			eliminated: false
		}
	];
}

function buildSession(overrides: Record<string, unknown> = {}) {
	const pair = buildPair();
	return {
		id: 11,
		mode: 'activities',
		filters: {},
		status: 'active',
		winner_data: null,
		created_at: '2026-01-01T00:00:00.000Z',
		items: pair,
		...overrides
	};
}

describe('decision routes', () => {
	it('POST /api/decisions returns unauthorized when user is missing', async () => {
		const response = await postDecisionsRoute({
			locals: { user: null },
			request: new Request('http://localhost/api/decisions', {
				method: 'POST',
				body: JSON.stringify({ mode: 'activities' })
			})
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('POST /api/decisions returns 400 for invalid body', async () => {
		const response = await postDecisionsRoute({
			locals: { user: { id: 7, username: 'alice' } },
			request: new Request('http://localhost/api/decisions', {
				method: 'POST',
				body: JSON.stringify({ filters: { effort_level: 'low' } })
			})
		} as never);

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('POST /api/decisions returns 422 when fewer than two items are available', async () => {
		const mode = {
			type: 'activities',
			label: 'Pick an Activity',
			fetchItems: vi.fn().mockResolvedValue([buildPair()[0]]),
			onWinner: vi.fn()
		};
		mocks.getMode.mockReturnValue(mode);

		const response = await postDecisionsRoute({
			locals: { user: { id: 7, username: 'alice' } },
			request: new Request('http://localhost/api/decisions', {
				method: 'POST',
				body: JSON.stringify({ mode: 'activities', filters: { effort_level: 'low' } })
			})
		} as never);

		expect(mode.fetchItems).toHaveBeenCalledWith({
			effort_level: 'low',
			user_id: 7
		});
		expect(mocks.createSession).not.toHaveBeenCalled();
		expect(response.status).toBe(422);
		await expect(response.json()).resolves.toEqual({ error: 'At least two items are required' });
	});

	it('POST /api/decisions creates a decision session and emits decisionSessionUpdated', async () => {
		const pair = buildPair();
		const mode = {
			type: 'activities',
			label: 'Pick an Activity',
			fetchItems: vi.fn().mockResolvedValue(pair),
			onWinner: vi.fn()
		};
		const session = buildSession();
		mocks.getMode.mockReturnValue(mode);
		mocks.createSession.mockResolvedValue(session);

		const response = await postDecisionsRoute({
			locals: { user: { id: 7, username: 'alice' } },
			request: new Request('http://localhost/api/decisions', {
				method: 'POST',
				body: JSON.stringify({ mode: 'activities' })
			})
		} as never);

		expect(mode.fetchItems).toHaveBeenCalledWith({ user_id: 7 });
		expect(mocks.createSession).toHaveBeenCalledWith({
			mode: 'activities',
			filters: {},
			items: pair
		});
		expect(mocks.emit).toHaveBeenCalledWith('decisionSessionUpdated', session);
		expect(response.status).toBe(201);
		await expect(response.json()).resolves.toEqual(session);
	});

	it('GET /api/decisions/[id] returns unauthorized when user is missing', async () => {
		const response = await getDecisionRoute({
			locals: { user: null },
			params: { id: '11' }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/decisions/[id] returns 400 for an invalid id', async () => {
		const response = await getDecisionRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: 'abc' }
		} as never);

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid decision id' });
	});

	it('GET /api/decisions/[id] returns 404 when the session does not exist', async () => {
		mocks.getSession.mockRejectedValue(new Error('Decision session not found'));

		const response = await getDecisionRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' }
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Decision session not found' });
	});

	it('GET /api/decisions/[id] returns the session', async () => {
		const session = buildSession();
		mocks.getSession.mockResolvedValue(session);

		const response = await getDecisionRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' }
		} as never);

		expect(mocks.getSession).toHaveBeenCalledWith(11);
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual(session);
	});

	it('POST /api/decisions/[id]/vote returns unauthorized when user is missing', async () => {
		const response = await postDecisionVoteRoute({
			locals: { user: null },
			params: { id: '11' },
			request: new Request('http://localhost/api/decisions/11/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: 101 })
			})
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('POST /api/decisions/[id]/vote returns 400 for invalid session id', async () => {
		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: 'bad' },
			request: new Request('http://localhost/api/decisions/bad/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: 101 })
			})
		} as never);

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid decision id' });
	});

	it('POST /api/decisions/[id]/vote returns 400 for invalid body', async () => {
		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' },
			request: new Request('http://localhost/api/decisions/11/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: '101' })
			})
		} as never);

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('POST /api/decisions/[id]/vote returns 404 when the session does not exist', async () => {
		mocks.getCurrentPair.mockRejectedValue(new Error('Decision session not found'));

		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' },
			request: new Request('http://localhost/api/decisions/11/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: 101 })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Decision session not found' });
	});

	it('POST /api/decisions/[id]/vote returns 400 when voted item is not in current pair', async () => {
		mocks.getCurrentPair.mockResolvedValue(buildPair());

		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' },
			request: new Request('http://localhost/api/decisions/11/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: 999 })
			})
		} as never);

		expect(mocks.castVote).not.toHaveBeenCalled();
		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Item is not in current decision pair' });
	});

	it('POST /api/decisions/[id]/vote casts vote and emits decisionVoteCast for active sessions', async () => {
		const sessionId = 11;
		const pair = buildPair(sessionId);
		const nextPair = [
			{ ...pair[0], id: 201, round: 2 },
			{ ...pair[1], id: 202, round: 2 }
		];
		const updatedSession = buildSession({ id: sessionId, items: nextPair, status: 'active' });
		mocks.getCurrentPair.mockResolvedValueOnce(pair).mockResolvedValueOnce(nextPair);
		mocks.castVote.mockResolvedValue(updatedSession);

		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: String(sessionId) },
			request: new Request(`http://localhost/api/decisions/${sessionId}/vote`, {
				method: 'POST',
				body: JSON.stringify({ item_id: pair[0].id })
			})
		} as never);

		expect(mocks.castVote).toHaveBeenCalledWith({
			sessionId,
			winnerItemId: pair[0].id,
			loserItemId: pair[1].id
		});
		expect(mocks.getCurrentPair).toHaveBeenNthCalledWith(1, sessionId);
		expect(mocks.getCurrentPair).toHaveBeenNthCalledWith(2, sessionId);
		expect(mocks.emit).toHaveBeenCalledWith('decisionVoteCast', {
			sessionId,
			itemId: pair[0].id,
			currentPair: nextPair
		});
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ ok: true, status: 'active' });
	});

	it('POST /api/decisions/[id]/vote returns 409 for decision state conflicts', async () => {
		mocks.getCurrentPair.mockResolvedValue(buildPair());
		mocks.castVote.mockRejectedValue(
			new Error('Winner or loser item not found in active decision session')
		);

		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: '11' },
			request: new Request('http://localhost/api/decisions/11/vote', {
				method: 'POST',
				body: JSON.stringify({ item_id: 101 })
			})
		} as never);

		expect(response.status).toBe(409);
		await expect(response.json()).resolves.toEqual({
			error: 'Winner or loser item not found in active decision session'
		});
	});

	it('POST /api/decisions/[id]/vote runs onWinner and emits decisionSessionComplete for completed sessions', async () => {
		const sessionId = 11;
		const pair = buildPair(sessionId);
		const winner = { ...pair[0], round: 2, votes: 0, eliminated: false };
		const loser = { ...pair[1], eliminated: true };
		const completedSession = buildSession({
			id: sessionId,
			status: 'complete',
			winner_data: winner.item_data,
			items: [winner, loser]
		});
		const mode = {
			type: 'activities',
			label: 'Pick an Activity',
			fetchItems: vi.fn(),
			onWinner: vi.fn().mockResolvedValue(undefined)
		};
		mocks.getCurrentPair.mockResolvedValue(pair);
		mocks.castVote.mockResolvedValue(completedSession);
		mocks.getMode.mockReturnValue(mode);

		const response = await postDecisionVoteRoute({
			locals: { user: { id: 7, username: 'alice' } },
			params: { id: String(sessionId) },
			request: new Request(`http://localhost/api/decisions/${sessionId}/vote`, {
				method: 'POST',
				body: JSON.stringify({ item_id: pair[0].id })
			})
		} as never);

		expect(mode.onWinner).toHaveBeenCalledWith(winner);
		expect(mocks.emit).toHaveBeenCalledWith('decisionSessionComplete', completedSession);
		expect(mocks.emit).not.toHaveBeenCalledWith('decisionVoteCast', expect.anything());
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ ok: true, status: 'complete' });
	});
});
