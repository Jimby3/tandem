import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from '../../pages/SettingsPage';
import authReducer from '../../store/slices/authSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';
import api from '../../services/api';

vi.mock('../../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../../components/Settings/SuggestionsForm', () => ({
  default: () => <div>Suggestions</div>,
}));

vi.mock('../../components/Settings/NotificationSettings', () => ({
  default: () => <div>Notification settings</div>,
}));

vi.mock('../../components/Calendar/CalendarStatus', () => ({
  default: () => <div>Calendar status</div>,
}));

vi.mock('../../components/Calendar/CalendarConnectButton', () => ({
  default: () => <button type="button">Connect calendar</button>,
}));

vi.mock('../../api/calendar', () => ({
  disconnectCalendar: vi.fn(),
}));

function renderPage() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
    },
  });

  render(
    <Provider store={store}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </Provider>
  );

  return store;
}

describe('Settings export and restore contract (RED)', () => {
  let originalCreateObjectURL;
  let originalRevokeObjectURL;
  let originalCreateElement;
  let createElementSpy;
  let anchor;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-04T08:00:00.000Z'));

    anchor = {
      href: '',
      download: '',
      click: vi.fn(),
    };

    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalCreateElement = document.createElement.bind(document);
    URL.createObjectURL = vi.fn(() => 'blob:backup-json');
    URL.revokeObjectURL = vi.fn();

    createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
      if (tagName === 'a') {
        return anchor;
      }
      return originalCreateElement(tagName);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    createElementSpy.mockRestore();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  test('EXPORT-01 EXPORT-02 EXPORT-03: clicking export calls /backup/export and downloads tandem-backup-YYYY-MM-DD.json', async () => {
    api.get.mockResolvedValue({
      data: {
        exportVersion: 1,
        data: { activities: [], rememberEntries: [] },
      },
    });

    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /download backup json/i }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/backup/export');
    });

    expect(anchor.download).toBe('tandem-backup-2026-04-04.json');
  });

  test('EXPORT-04: selecting a backup file and restoring posts to /backup/restore with success notification', async () => {
    api.post.mockResolvedValue({ data: { restored: true } });
    const store = renderPage();

    const file = new File(
      [JSON.stringify({ exportVersion: 1, data: {} })],
      'backup.json',
      { type: 'application/json' }
    );

    fireEvent.change(screen.getByLabelText(/backup json file/i), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /restore backup/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalled();
    });

    expect(api.post.mock.calls[0][0]).toBe('/backup/restore');
    expect(
      store.getState().notifications.items.some((item) => /restored/i.test(item.message))
    ).toBe(true);
  });

  test('EXPORT-04 negative: invalid restore response shows error notification and no false success', async () => {
    api.post.mockRejectedValue({
      response: { data: { error: 'Invalid backup payload' } },
    });
    const store = renderPage();

    const file = new File(
      [JSON.stringify({ invalid: true })],
      'invalid.json',
      { type: 'application/json' }
    );

    fireEvent.change(screen.getByLabelText(/backup json file/i), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: /restore backup/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalled();
    });

    const messages = store.getState().notifications.items.map((item) => item.message);
    expect(messages.some((message) => /error|failed|invalid/i.test(message))).toBe(true);
    expect(messages.some((message) => /restored/i.test(message))).toBe(false);
  });
});
