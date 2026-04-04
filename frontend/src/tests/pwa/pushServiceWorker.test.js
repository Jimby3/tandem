import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { describe, expect, test, vi } from 'vitest';

function loadServiceWorker(overrides = {}) {
  const listeners = {};
  const self = {
    addEventListener: (type, handler) => {
      listeners[type] = handler;
    },
    registration: {
      showNotification: vi.fn().mockResolvedValue(undefined),
    },
    clients: {
      matchAll: vi.fn().mockResolvedValue([]),
      openWindow: vi.fn().mockResolvedValue(undefined),
    },
    ...overrides.self,
  };

  const context = vm.createContext({
    self,
    caches: {
      open: vi.fn().mockResolvedValue({ addAll: vi.fn().mockResolvedValue(undefined) }),
      match: vi.fn().mockResolvedValue(null),
      ...overrides.caches,
    },
    fetch: vi.fn().mockResolvedValue({ ok: true }),
    console,
  });

  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  const source = fs.readFileSync(swPath, 'utf8');
  vm.runInContext(source, context);
  return { listeners, self };
}

describe('service worker push fallback behavior', () => {
  test('registers push and notificationclick handlers for installed PWA push', () => {
    const { listeners } = loadServiceWorker();

    expect(listeners.push).toBeTypeOf('function');
    expect(listeners.notificationclick).toBeTypeOf('function');
  });

  test('shows push payload content and fallback body when push event arrives', async () => {
    const { listeners, self } = loadServiceWorker();
    const waitUntil = vi.fn((promise) => promise);
    const event = {
      data: {
        json: () => ({
          title: 'New schedule update',
          message: 'Your partner proposed a schedule',
          url: '/requests',
        }),
      },
      waitUntil,
    };

    await listeners.push(event);

    expect(waitUntil).toHaveBeenCalled();
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      'New schedule update',
      expect.objectContaining({
        body: 'Your partner proposed a schedule',
        data: expect.objectContaining({ url: '/requests' }),
      })
    );
  });
});
