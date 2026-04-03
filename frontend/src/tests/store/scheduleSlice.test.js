import { describe, test, expect, vi, beforeEach } from 'vitest';
import scheduleReducer, {
  markScheduleDone,
  proposeSchedule,
  socketAutoCompleted,
  socketProposalExpired,
} from '../../store/slices/scheduleSlice';

vi.mock('../../services/api', () => ({
  default: {
    post: vi.fn(),
    patch: vi.fn(),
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

  test('socketAutoCompleted reconciles scheduleDone payload shape using scheduleId and manual source', () => {
    const initialState = {
      items: [{ id: 81 }, { id: 82 }],
      pending: [{ id: 81 }, { id: 83 }],
      sentPending: [{ id: 81 }, { id: 84 }],
      next: { id: 81, activity_title: 'Movie' },
      lastAutoCompletedScheduleId: null,
      loading: false,
      error: null,
    };

    const nextState = scheduleReducer(
      initialState,
      socketAutoCompleted({
        scheduleId: 81,
        activityId: 303,
        source: 'manual',
      })
    );

    expect(nextState.items.map((s) => s.id)).toEqual([82]);
    expect(nextState.pending.map((s) => s.id)).toEqual([83]);
    expect(nextState.sentPending.map((s) => s.id)).toEqual([84]);
    expect(nextState.next).toBeNull();
    expect(nextState.lastAutoCompletedScheduleId).toBe(81);
  });
});

describe('scheduleSlice markScheduleDone manual lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('thunk success calls PATCH /schedule/:id/done and returns completion payload', async () => {
    const { default: api } = await import('../../services/api');
    const payload = {
      schedule: { id: 44, status: 'Done' },
      activity: { id: 9, status: 'Done' },
      completed: true,
    };
    api.patch.mockResolvedValue({ data: payload });

    const dispatch = vi.fn((action) => action);
    const getState = vi.fn(() => ({}));
    const thunkAction = markScheduleDone({ id: 44 });
    const result = await thunkAction(dispatch, getState, undefined);

    expect(api.patch).toHaveBeenCalledWith('/schedule/44/done');
    expect(result.type).toBe('schedule/markDone/fulfilled');
    expect(result.payload).toEqual(payload);
  });

  test('thunk rejection keeps schedule collections and stores before start backend error', async () => {
    const initialState = {
      items: [{ id: 51 }],
      pending: [{ id: 52 }],
      sentPending: [{ id: 53 }],
      next: { id: 51 },
      lastAutoCompletedScheduleId: null,
      loading: false,
      error: null,
    };

    const action = {
      type: markScheduleDone.rejected.type,
      payload: 'cannot mark done before start',
    };

    const nextState = scheduleReducer(initialState, action);

    expect(nextState.items).toEqual(initialState.items);
    expect(nextState.pending).toEqual(initialState.pending);
    expect(nextState.sentPending).toEqual(initialState.sentPending);
    expect(nextState.next).toEqual(initialState.next);
    expect(nextState.error).toBe('cannot mark done before start');
  });

  test('fulfilled reducer removes matching schedule from items/pending/sentPending and clears next', () => {
    const initialState = {
      items: [{ id: 71 }, { id: 72 }],
      pending: [{ id: 71 }, { id: 73 }],
      sentPending: [{ id: 71 }, { id: 74 }],
      next: { id: 71, activity_title: 'Picnic' },
      lastAutoCompletedScheduleId: null,
      loading: false,
      error: null,
    };

    const action = {
      type: markScheduleDone.fulfilled.type,
      payload: {
        schedule: { id: 71, status: 'Done' },
        activity: { id: 999, status: 'Done' },
        completed: true,
      },
    };

    const nextState = scheduleReducer(initialState, action);
    expect(nextState.items.map((s) => s.id)).toEqual([72]);
    expect(nextState.pending.map((s) => s.id)).toEqual([73]);
    expect(nextState.sentPending.map((s) => s.id)).toEqual([74]);
    expect(nextState.next).toBeNull();
  });
});
