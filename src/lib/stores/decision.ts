import { writable } from 'svelte/store';
import type { DecisionSession } from '$lib/types.js';

type DecisionSocketEvent = 'decisionSessionUpdated' | 'decisionVoteCast' | 'decisionSessionComplete';

type DecisionVoteCastPayload = {
	sessionId?: number;
	itemId?: number;
	currentPair?: DecisionSession['items'];
};

type VoteResponse = {
	ok: boolean;
	status: DecisionSession['status'];
};

async function readErrorMessage(response: Response) {
	const responseForJson = typeof response.clone === 'function' ? response.clone() : response;
	try {
		const payload = (await responseForJson.json()) as { error?: unknown };
		if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
			return payload.error;
		}
	} catch {
		// fall through to text/body fallback
	}

	const responseForText = typeof response.clone === 'function' ? response.clone() : response;
	try {
		const text = await responseForText.text();
		if (text.trim().length > 0) {
			return text;
		}
	} catch {
		// fall through to status fallback
	}

	return `Request failed with status ${response.status}`;
}

export function createDecisionStore(fetchImpl: typeof fetch = fetch) {
	const { subscribe, set, update } = writable<DecisionSession | null>(null);

	async function startSession(mode: string, filters: Record<string, unknown> = {}) {
		const response = await fetchImpl('/api/decisions', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ mode, filters })
		});

		if (!response.ok) {
			throw new Error(await readErrorMessage(response));
		}

		const session = (await response.json()) as DecisionSession;
		set(session);
		return session;
	}

	async function vote(sessionId: number, itemId: number) {
		const response = await fetchImpl(`/api/decisions/${sessionId}/vote`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ item_id: itemId })
		});

		if (!response.ok) {
			throw new Error(await readErrorMessage(response));
		}

		return (await response.json()) as VoteResponse;
	}

	function handleSocketEvent(event: DecisionSocketEvent, payload: DecisionSession | DecisionVoteCastPayload) {
		if (event === 'decisionSessionUpdated' || event === 'decisionSessionComplete') {
			set(payload as DecisionSession);
			return;
		}

	if (event === 'decisionVoteCast') {
		const votePayload = payload as DecisionVoteCastPayload;
		update((session) => {
			if (!session || votePayload.sessionId !== session.id || !Array.isArray(votePayload.currentPair)) {
				return session;
			}

			const currentPair = votePayload.currentPair;
			const pairById = new Map(currentPair.map((item) => [item.id, item]));
			const mergedItems = session.items.map((item) => pairById.get(item.id) ?? item);
			const seenIds = new Set(mergedItems.map((item) => item.id));

			for (const pairItem of currentPair) {
				if (!seenIds.has(pairItem.id)) {
					mergedItems.push(pairItem);
					seenIds.add(pairItem.id);
				}
			}

			return {
				...session,
				items: mergedItems
			};
		});
	}
}

	function clear() {
		set(null);
	}

	return {
		subscribe,
		startSession,
		vote,
		handleSocketEvent,
		clear
	};
}

export const decisionStore = createDecisionStore();
