import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import CountdownWidget from '../../../components/Scheduling/CountdownWidget';
import scheduleReducer, { socketAutoCompleted } from '../../../store/slices/scheduleSlice';
import api from '../../../services/api';

vi.mock('../../../services/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('CountdownWidget lifecycle reconciliation', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows empty state after socket-driven auto-complete removes current next schedule', async () => {
    const proposedTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    api.get.mockResolvedValue({
      data: {
        id: 77,
        activity_title: 'Arcade Night',
        proposed_time: proposedTime,
      },
    });

    const store = configureStore({
      reducer: { schedule: scheduleReducer },
      preloadedState: {
        schedule: {
          items: [],
          pending: [],
          sentPending: [],
          next: null,
          lastAutoCompletedScheduleId: null,
          loading: false,
          error: null,
        },
      },
    });

    render(
      <Provider store={store}>
        <CountdownWidget />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Up Next')).toBeTruthy();
      expect(screen.getByText('Arcade Night')).toBeTruthy();
    });

    store.dispatch(socketAutoCompleted({ scheduleId: 77 }));

    await waitFor(() => {
      expect(
        screen.getByText('No scheduled activities yet. Propose one to start your countdown.')
      ).toBeTruthy();
    });
  });
});
