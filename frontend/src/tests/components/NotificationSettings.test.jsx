import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import NotificationSettings from '../../components/Settings/NotificationSettings';
import * as pushApi from '../../services/pushApi';

vi.mock('../../services/pushApi');

describe('NotificationSettings', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
  });

  test('shows explicit VAPID setup guidance when push enable fails with missing-vapid-key', async () => {
    pushApi.enablePushNotifications.mockResolvedValue({
      subscribed: false,
      reason: 'missing-vapid-key',
    });

    render(<NotificationSettings />);
    fireEvent.click(screen.getByText('Enable Push Notifications'));

    await waitFor(() => {
      expect(
        screen.queryByText(
          /set VITE_PUSH_VAPID_PUBLIC_KEY and matching backend PUSH_VAPID_PUBLIC_KEY\/PUSH_VAPID_PRIVATE_KEY values/i
        )
      ).not.toBeNull();
    });
  });

  test('keeps generic fallback copy for non-VAPID push failures', async () => {
    pushApi.enablePushNotifications.mockResolvedValue({
      subscribed: false,
      reason: 'network-error',
    });

    render(<NotificationSettings />);
    fireEvent.click(screen.getByText('Enable Push Notifications'));

    await waitFor(() => {
      expect(
        screen.queryByText('Push delivery failed. Open Requests to respond in-app and continue.')
      ).not.toBeNull();
    });
  });
});
