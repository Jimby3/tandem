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

describe('RequestsPage confirmed schedules visibility', () => {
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

  test('includes confirmed schedules access path beyond pending proposals', async () => {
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
      expect(screen.getByText(/Confirmed Schedules/i)).toBeTruthy();
      expect(screen.getByText(/Started Escape Room/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /mark done/i })).toBeTruthy();
    });
  });
});
