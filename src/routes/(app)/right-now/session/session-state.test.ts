import { describe, expect, it } from 'vitest';
import type { DecisionItem, DecisionSession } from '$lib/types.js';

const { getCurrentPair, getModeLabel, getVoteTargetItemId, parseSessionId } = await import(
  './session-state.js'
);

function buildItem(overrides: Partial<DecisionItem> = {}): DecisionItem {
  return {
    id: 100,
    session_id: 21,
    mode: 'activities',
    item_id: 50,
    item_data: { title: 'Example' },
    round: 1,
    votes: 0,
    eliminated: false,
    ...overrides
  };
}

function buildSession(overrides: Partial<DecisionSession> = {}): DecisionSession {
  return {
    id: 21,
    mode: 'activities',
    filters: {},
    status: 'active',
    winner_data: null,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    items: [
      buildItem({ id: 101, round: 2 }),
      buildItem({ id: 102, round: 1 }),
      buildItem({ id: 103, round: 1 }),
      buildItem({ id: 104, round: 3, eliminated: true })
    ],
    ...overrides
  };
}

describe('right-now session state helpers', () => {
  it('parseSessionId accepts positive integer ids only', () => {
    expect(parseSessionId('42')).toBe(42);
    expect(parseSessionId('0')).toBeNull();
    expect(parseSessionId('-1')).toBeNull();
    expect(parseSessionId('abc')).toBeNull();
    expect(parseSessionId(null)).toBeNull();
  });

  it('getModeLabel returns user-friendly labels for supported modes', () => {
    expect(getModeLabel('activities')).toBe('Pick an Activity');
    expect(getModeLabel('watch')).toBe('Watch Together');
    expect(getModeLabel('unknown')).toBe('Decision mode');
  });

  it('getCurrentPair returns the first active pair in the lowest active round', () => {
    const session = buildSession();

    expect(getCurrentPair(session)).toEqual([
      expect.objectContaining({ id: 102, round: 1 }),
      expect.objectContaining({ id: 103, round: 1 })
    ]);
  });

  it('getCurrentPair returns null when no active round has at least two items', () => {
    const session = buildSession({
      items: [
        buildItem({ id: 111, round: 1 }),
        buildItem({ id: 112, round: 2, eliminated: true }),
        buildItem({ id: 113, round: 3 })
      ]
    });

    expect(getCurrentPair(session)).toBeNull();
  });

  it('getVoteTargetItemId maps yes to the same item and pass to the opposite item', () => {
    const pair = [buildItem({ id: 120 }), buildItem({ id: 121 })] as [DecisionItem, DecisionItem];

    expect(getVoteTargetItemId(pair, { itemId: 120, choice: 'yes' })).toBe(120);
    expect(getVoteTargetItemId(pair, { itemId: 120, choice: 'pass' })).toBe(121);
    expect(getVoteTargetItemId(pair, { itemId: 999, choice: 'yes' })).toBeNull();
  });
});
