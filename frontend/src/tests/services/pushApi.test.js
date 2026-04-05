import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { requestPushPermission } from '../../services/pushApi';

describe('pushApi iOS eligibility checks', () => {
  const originalNotification = global.Notification;
  const originalNavigator = global.navigator;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(global, 'navigator', {
      configurable: true,
      value: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
        platform: 'iPhone',
        maxTouchPoints: 5,
        standalone: false,
      },
    });
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  });

  afterAll(() => {
    Object.defineProperty(global, 'navigator', { configurable: true, value: originalNavigator });
    global.Notification = originalNotification;
    window.matchMedia = originalMatchMedia;
  });

  test('returns pwa-required on iOS when not running as installed app', async () => {
    global.Notification = {
      requestPermission: vi.fn().mockResolvedValue('granted'),
    };

    const result = await requestPushPermission();

    expect(result).toEqual({ granted: false, reason: 'pwa-required' });
    expect(global.Notification.requestPermission).not.toHaveBeenCalled();
  });

  test('requests permission when iOS app is in standalone mode', async () => {
    global.Notification = {
      requestPermission: vi.fn().mockResolvedValue('granted'),
    };
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });

    const result = await requestPushPermission();

    expect(global.Notification.requestPermission).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ granted: true, permission: 'granted' });
  });

  test('returns unsupported when Notification API is unavailable', async () => {
    global.Notification = undefined;

    const result = await requestPushPermission();

    expect(result).toEqual({ granted: false, reason: 'unsupported' });
  });
});
