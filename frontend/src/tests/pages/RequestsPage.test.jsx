import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import RequestsPage from '../../pages/RequestsPage';
import scheduleReducer from '../../store/slices/scheduleSlice';
import scoresReducer from '../../store/slices/scoresSlice';
import deletionRequestsReducer from '../../store/slices/deletionRequestsSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';
import api from '../../services/api';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

function renderPage(preloadedState) {
  const store = configureStore({
    reducer: {
      schedule: scheduleReducer,
      scores: scoresReducer,
      deletionRequests: deletionRequestsReducer,
      notifications: notificationsReducer,
    },
    preloadedState,
  });

  render(
    <Provider store={store}>
      <MemoryRouter>
        <RequestsPage />
      </MemoryRouter>
    </Provider>
  );
}

describe('RequestsPage request flow', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url === '/scores/ready') {
        return Promise.resolve({ data: { activities: [] } });
      }
      if (url === '/scores/sent-pending') {
        return Promise.resolve({ data: { activities: [] } });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('does not render confirmed schedules panel on requests page', async () => {
    renderPage({
      schedule: {
        items: [
          {
            id: 41,
            status: 'confirmed',
            activity_title: 'Started Escape Room',
            scheduled_for: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          },
        ],
        pending: [],
        sentPending: [],
        next: null,
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      scores: {
        readyToScore: [],
        sentPending: [],
        byActivity: {},
        loading: false,
        error: null,
      },
      deletionRequests: {
        items: [],
        sentItems: [],
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    await waitFor(() => {
      expect(screen.queryByText(/Confirmed Schedules/i)).toBeNull();
      expect(screen.queryByText(/Started Escape Room/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /mark done/i })).toBeNull();
    });
  });

  test('renders notification fallback queue items and fallback error copy when push fails', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/scores/ready') {
        return Promise.resolve({ data: { activities: [] } });
      }
      if (url === '/scores/sent-pending') {
        return Promise.resolve({ data: { activities: [] } });
      }
      if (url === '/schedule/pending') {
        return Promise.resolve({
          data: [
            {
              id: 71,
              activity_title: 'Fallback Dinner Plan',
              proposed_time: new Date(Date.now() + 3600 * 1000).toISOString(),
              push_status: 'failed',
            },
          ],
        });
      }
      if (url === '/schedule/sent-pending') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/deletion-requests/pending' || url === '/deletion-requests/sent-pending') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    renderPage({
      schedule: {
        items: [],
        pending: [],
        sentPending: [],
        next: null,
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      scores: {
        readyToScore: [],
        sentPending: [],
        byActivity: {},
        loading: false,
        error: null,
      },
      deletionRequests: {
        items: [],
        sentItems: [],
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    await waitFor(() => {
      expect(screen.queryByText(/fallback dinner plan/i)).not.toBeNull();
      expect(
        screen.queryByText(/Push delivery failed\. Open Requests to respond in-app and continue\./i)
      ).not.toBeNull();
    });
  });

  test('shows fallback empty state copy when no pending notification-backed requests exist', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/scores/ready' || url === '/scores/sent-pending') {
        return Promise.resolve({ data: { activities: [] } });
      }
      return Promise.resolve({ data: [] });
    });

    renderPage({
      schedule: {
        items: [],
        pending: [],
        sentPending: [],
        next: null,
        lastAutoCompletedScheduleId: null,
        loading: false,
        error: null,
      },
      scores: {
        readyToScore: [],
        sentPending: [],
        byActivity: {},
        loading: false,
        error: null,
      },
      deletionRequests: {
        items: [],
        sentItems: [],
        loading: false,
        error: null,
      },
      notifications: { items: [] },
    });

    await waitFor(() => {
      expect(screen.queryByText(/No pending notifications/i)).not.toBeNull();
      expect(
        screen.queryByText(/New schedule updates and requests will appear here automatically/i)
      ).not.toBeNull();
    });
  });
});
