import type { DecisionItem, DecisionSession } from '$lib/types.js';

export type SwipeVoteDetail = {
  itemId: number;
  choice: 'pass' | 'yes';
};

export function parseSessionId(value: string | null): number | null {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function getModeLabel(mode: string): string {
  if (mode === 'activities') {
    return 'Pick an Activity';
  }

  if (mode === 'watch') {
    return 'Watch Together';
  }

  return 'Decision mode';
}

export function getCurrentPair(session: DecisionSession | null): [DecisionItem, DecisionItem] | null {
  if (!session) {
    return null;
  }

  const itemsByRound = new Map<number, DecisionItem[]>();

  for (const item of session.items) {
    if (item.eliminated) {
      continue;
    }

    const currentRoundItems = itemsByRound.get(item.round) ?? [];
    currentRoundItems.push(item);
    itemsByRound.set(item.round, currentRoundItems);
  }

  const rounds = [...itemsByRound.keys()].sort((left, right) => left - right);

  for (const round of rounds) {
    const roundItems = itemsByRound.get(round);
    if (!roundItems || roundItems.length < 2) {
      continue;
    }

    const [first, second] = [...roundItems].sort((left, right) => left.id - right.id);
    if (!first || !second) {
      continue;
    }

    return [first, second];
  }

  return null;
}

export function getVoteTargetItemId(
  pair: [DecisionItem, DecisionItem],
  vote: SwipeVoteDetail
): number | null {
  const [first, second] = pair;
  if (vote.itemId !== first.id && vote.itemId !== second.id) {
    return null;
  }

  if (vote.choice === 'yes') {
    return vote.itemId;
  }

  return vote.itemId === first.id ? second.id : first.id;
}
