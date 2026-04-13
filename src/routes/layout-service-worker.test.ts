import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('+layout service worker registration', () => {
beforeEach(() => {
vi.resetModules();
});

afterEach(() => {
vi.unstubAllGlobals();
vi.restoreAllMocks();
vi.resetModules();
});

it('registers the service worker in the browser', async () => {
vi.doMock('$app/environment', () => ({ browser: true }));
const register = vi.fn().mockResolvedValue({});
vi.stubGlobal('navigator', { serviceWorker: { register } });

await import('./+layout.js');

expect(register).toHaveBeenCalledWith('/sw.js');
expect(register).toHaveBeenCalledTimes(1);
});

it('warns when service worker registration fails', async () => {
vi.doMock('$app/environment', () => ({ browser: true }));
const error = new Error('registration failed');
const register = vi.fn().mockRejectedValue(error);
const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
vi.stubGlobal('navigator', { serviceWorker: { register } });

await import('./+layout.js');
await Promise.resolve();

expect(register).toHaveBeenCalledWith('/sw.js');
expect(warnSpy).toHaveBeenCalledWith('Service worker registration failed:', error);
});

it('does not register outside the browser', async () => {
vi.doMock('$app/environment', () => ({ browser: false }));
const register = vi.fn();
vi.stubGlobal('navigator', { serviceWorker: { register } });

await import('./+layout.js');

expect(register).not.toHaveBeenCalled();
});
});
