import { describe, test, expect, vi, beforeEach } from 'vitest';
import scheduleReducer, {
  proposeSchedule,
  socketAutoCompleted,
  socketProposalExpired,
} from '../../store/slices/scheduleSlice';

vi.mock('../../services/api', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('scheduleSlice proposeSchedule payload contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('thunk resolves full { schedule, conflicts } payload', async () => {
    const { default: api } = await import('../../services/api');
    const payload = {
      schedule: { id: 15, status: 'Pending' },
      conflicts: [{ id: 'c1' }, { id: 'c2' }],
    };
    api.post.mockResolvedValue({ data: payload });

    const dispatch = vi.fn((action) => action);
    const getState = vi.fn(() => ({}));
    const thunkAction = proposeSchedule({
      activityId: 7,
      proposed_time: '2026-05-01T10:00:00.000Z',
    });
    const result = await thunkAction(dispatch, getState, undefined);

    expect(result.type).toBe('schedule/propose/fulfilled');
    expect(result.payload).toEqual(payload);

    const nextState = scheduleReducer(undefined, result);
    expect(nextState.sentPending).toHaveLength(1);
    expect(nextState.sentPending[0]).toEqual(payload.schedule);
  });
});

describe('scheduleSlice lifecycle socket reconciliation', () => {
  test('socketAutoCompleted removes schedule from items/pending/sentPending and clears matching next', () => {
    const initialState = {
      items: [{ id: 10 }, { id: 11 }],
      pending: [{ id: 10 }, { id: 12 }],
      sentPending: [{ id: 10 }, { id: 13 }],
      next: { id: 10, activity_title: 'Dinner' },
      lastAutoCompletedScheduleId: null,
      loading: false,
      error: null,
    };

    const nextState = scheduleReducer(
      initialState,
      socketAutoCompleted({
        scheduleId: 10,
        activityId: 200,
        scheduleStatus: 'Done',
        activityStatus: 'Done',
      })
    );

    expect(nextState.items.map((s) => s.id)).toEqual([11]);
    expect(nextState.pending.map((s) => s.id)).toEqual([12]);
    expect(nextState.sentPending.map((s) => s.id)).toEqual([13]);
    expect(nextState.next).toBeNull();
    expect(nextState.lastAutoCompletedScheduleId).toBe(10);
  });

  test('socketProposalExpired removes expired schedule from pending and sent pending lists', () => {
    const initialState = {
      items: [{ id: 20 }],
      pending: [{ id: 30 }, { id: 31 }],
      sentPending: [{ id: 31 }, { id: 32 }],
      next: null,
      lastAutoCompletedScheduleId: null,
      loading: false,
      error: null,
    };

    const nextState = scheduleReducer(
      initialState,
      socketProposalExpired({
        scheduleId: 31,
      })
    );

    expect(nextState.pending.map((s) => s.id)).toEqual([30]);
    expect(nextState.sentPending.map((s) => s.id)).toEqual([32]);
    expect(nextState.items.map((s) => s.id)).toEqual([20]);
  });
});
