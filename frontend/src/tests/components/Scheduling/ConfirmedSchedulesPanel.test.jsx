import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import scheduleReducer from '../../../store/slices/scheduleSlice';
import notificationsReducer from '../../../store/slices/notificationsSlice';
import ConfirmedSchedulesPanel from '../../../components/Scheduling/ConfirmedSchedulesPanel';
import api from '../../../services/api';

vi.mock('../../../services/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

function renderWithStore(preloadedState) {
  const store = configureStore({
    reducer: {
      schedule: scheduleReducer,
      notifications: notificationsReducer,
    },
    preloadedState,
  });

  render(
    <Provider store={store}>
      <ConfirmedSchedulesPanel />
    </Provider>
  );

  return store;
}

describe('ConfirmedSchedulesPanel', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('renders both upcoming and started confirmed schedules with activity/time details', () => {
    const now = Date.now();
    renderWithStore({
      schedule: {
        items: [
          {
            id: 1,
            status: 'confirmed',
            activity_title: 'Future Picnic',
            scheduled_for: new Date(now + 60 * 60 * 1000).toISOString(),
          },
          {
            id: 2,
            status: 'confirmed',
            activity_title: 'Started Board Game',
            scheduled_for: new Date(now - 30 * 60 * 1000).toISOString(),
          },
        ],
        pending: [],
        sentPending: [],
        next: null,
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    expect(screen.getByText(/Future Picnic/i)).toBeTruthy();
    expect(screen.getByText(/Started Board Game/i)).toBeTruthy();
    expect(screen.getByText('Upcoming')).toBeTruthy();
    expect(screen.getAllByText('Started').length).toBeGreaterThan(0);
  });

  test('started schedule mark done removes it after success', async () => {
    api.patch.mockResolvedValue({
      data: {
        schedule: { id: 2, status: 'Done' },
        activity: { id: 99, status: 'Done' },
        completed: true,
      },
    });

    renderWithStore({
      schedule: {
        items: [
          {
            id: 2,
            status: 'confirmed',
            activity_title: 'Started Hike',
            scheduled_for: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          },
        ],
        pending: [],
        sentPending: [],
        next: { id: 2, activity_title: 'Started Hike' },
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    fireEvent.click(screen.getByRole('button', { name: /mark done/i }));

    await waitFor(() => {
      expect(screen.queryByText('Started Hike')).toBeNull();
    });
  });

  test('before start mark done shows backend rejection and keeps schedule visible', async () => {
    api.patch.mockRejectedValue({
      response: {
        data: {
          error: 'cannot mark done before start',
        },
      },
    });

    renderWithStore({
      schedule: {
        items: [
          {
            id: 5,
            status: 'confirmed',
            activity_title: 'Later Dinner',
            scheduled_for: new Date(Date.now() + 90 * 60 * 1000).toISOString(),
          },
        ],
        pending: [],
        sentPending: [],
        next: null,
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    fireEvent.click(screen.getByRole('button', { name: /mark done/i }));

    await waitFor(() => {
      expect(screen.getByText(/cannot mark done before start/i)).toBeTruthy();
      expect(screen.getByText('Later Dinner')).toBeTruthy();
    });
  });
});
