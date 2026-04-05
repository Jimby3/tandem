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

  test('shows polished empty state when no incoming or sent requests exist', async () => {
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
      expect(screen.queryByText(/You’re all caught up/i)).not.toBeNull();
      expect(
        screen.queryByText(/New scores, schedules, and deletion requests will appear here\./i)
      ).not.toBeNull();
      expect(screen.queryByText(/Sent Requests/i)).toBeNull();
    });
  });

  test('renders cancel controls for sent pending requests', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/scores/ready' || url === '/scores/sent-pending') {
        return Promise.resolve({ data: { activities: [] } });
      }
      if (url === '/schedule/pending') return Promise.resolve({ data: [] });
      if (url === '/schedule/sent-pending') {
        return Promise.resolve({
          data: [{ id: 301, activity_title: 'Date Night', proposed_time: '2026-06-01T18:00:00.000Z' }],
        });
      }
      if (url === '/deletion-requests/pending') return Promise.resolve({ data: [] });
      if (url === '/deletion-requests/sent-pending') {
        return Promise.resolve({ data: [{ id: 302, activity_title: 'Bowling', reason: 'Duplicate' }] });
      }
      return Promise.resolve({ data: [] });
    });
    api.patch.mockResolvedValue({ data: { id: 301, status: 'Cancelled' } });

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
      const buttons = screen.getAllByRole('button', { name: /Cancel Request/i });
      expect(buttons.length).toBeGreaterThan(0);
    });
  });
});
