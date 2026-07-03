import { beforeEach, describe, expect, it, vi } from 'vitest';

type ServiceWorkerHandler = (event: any) => void;

const handlers = new Map<string, ServiceWorkerHandler>();
const showNotification = vi.fn(() => Promise.resolve());
const cacheAddAll = vi.fn(() => Promise.resolve());
const cacheOpen = vi.fn(() =>
	Promise.resolve({
		addAll: cacheAddAll
	})
);
const cacheKeys = vi.fn(() => Promise.resolve<string[]>([]));
const cacheDelete = vi.fn(() => Promise.resolve(true));
const cacheMatch = vi.fn(() => Promise.resolve<Response | undefined>(undefined));

type StubClient = { url: string; navigate?: (url: string) => void; focus?: () => Promise<void> };
const matchAll = vi.fn(() => Promise.resolve<StubClient[]>([]));
const openWindow = vi.fn(() => Promise.resolve(undefined));
const claim = vi.fn(() => Promise.resolve());
const skipWaiting = vi.fn();
const navigate = vi.fn();
const focus = vi.fn(() => Promise.resolve());
const fetchMock = vi.fn(() => Promise.resolve(new Response('network')));

function createWaitableEvent(base: Record<string, unknown> = {}) {
	let pending: Promise<unknown> | null = null;
	return {
		...base,
		waitUntil: vi.fn((promise: Promise<unknown>) => {
			pending = promise;
		}),
		async flush() {
			if (pending) {
				await pending;
			}
		}
	};
}

function createFetchEvent(url: string, method = 'GET') {
	let pendingResponse: Promise<Response> | null = null;
	return {
		request: new Request(url, { method }),
		respondWith: vi.fn((response: Promise<Response>) => {
			pendingResponse = response;
		}),
		async resolveResponse() {
			if (!pendingResponse) {
				throw new Error('Missing response promise');
			}
			return pendingResponse;
		}
	};
}

function getHandler(eventName: string) {
	const handler = handlers.get(eventName);
	if (!handler) {
		throw new Error(`Missing ${eventName} handler`);
	}
	return handler;
}

beforeEach(async () => {
	handlers.clear();
	showNotification.mockReset();
	cacheAddAll.mockClear();
	cacheOpen.mockClear();
	cacheKeys.mockClear();
	cacheDelete.mockClear();
	cacheMatch.mockClear();
	matchAll.mockClear();
	openWindow.mockClear();
	claim.mockClear();
	skipWaiting.mockClear();
	navigate.mockClear();
	focus.mockClear();
	fetchMock.mockClear();
	vi.resetModules();

	vi.stubGlobal('caches', {
		open: cacheOpen,
		keys: cacheKeys,
		delete: cacheDelete,
		match: cacheMatch
	});
	vi.stubGlobal('fetch', fetchMock);
	vi.stubGlobal('self', {
		location: { origin: 'http://localhost' },
		registration: { showNotification },
		clients: { claim, matchAll, openWindow },
		skipWaiting,
		addEventListener: (eventName: string, handler: ServiceWorkerHandler) => {
			handlers.set(eventName, handler);
		}
	});

	// @ts-expect-error — sw.js is a classic service-worker script, imported for its side effects
	await import('../../../static/sw.js');
});

describe('service worker', () => {
	it('caches shell assets during install and activates immediately', async () => {
		const installHandler = getHandler('install');
		const event = createWaitableEvent();

		installHandler(event);
		await event.flush();

		expect(cacheOpen).toHaveBeenCalledWith('tandem-shell-v2');
		expect(cacheAddAll).toHaveBeenCalledWith(['/', '/login', '/activities', '/requests', '/right-now']);
		expect(skipWaiting).toHaveBeenCalledTimes(1);
	});

	it('cleans old caches during activate and claims clients', async () => {
		cacheKeys.mockResolvedValueOnce(['legacy-shell-v1', 'tandem-shell-v2']);
		const activateHandler = getHandler('activate');
		const event = createWaitableEvent();

		activateHandler(event);
		await event.flush();

		expect(cacheDelete).toHaveBeenCalledWith('legacy-shell-v1');
		expect(cacheDelete).not.toHaveBeenCalledWith('tandem-shell-v2');
		expect(claim).toHaveBeenCalledTimes(1);
	});

	it('serves cached app pages and bypasses /api requests', async () => {
		const fetchHandler = getHandler('fetch');
		const apiEvent = createFetchEvent('http://localhost/api/schedules');
		fetchHandler(apiEvent);
		expect(apiEvent.respondWith).not.toHaveBeenCalled();

		cacheMatch.mockResolvedValueOnce(new Response('cached shell'));
		const pageEvent = createFetchEvent('http://localhost/activities');
		fetchHandler(pageEvent);
		const response = await pageEvent.resolveResponse();

		expect(cacheMatch).toHaveBeenCalledWith(pageEvent.request);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(await response.text()).toBe('cached shell');
	});

	it('falls back to network fetch when no cached page exists', async () => {
		cacheMatch.mockResolvedValueOnce(undefined);
		fetchMock.mockResolvedValueOnce(new Response('network shell'));
		const fetchHandler = getHandler('fetch');
		const event = createFetchEvent('http://localhost/requests');

		fetchHandler(event);
		const response = await event.resolveResponse();

		expect(fetchMock).toHaveBeenCalledWith(event.request);
		expect(await response.text()).toBe('network shell');
	});

	it('shows push notifications from JSON payload data', async () => {
		const pushHandler = getHandler('push');
		const event = createWaitableEvent({
			data: {
				json: () => ({
					title: 'Schedule update',
					body: 'A schedule was proposed.',
					data: { type: 'schedule_proposed', scheduleId: 55 }
				}),
				text: () => ''
			}
		});

		pushHandler(event);
		await event.flush();

		expect(showNotification).toHaveBeenCalledWith(
			'Schedule update',
			expect.objectContaining({
				body: 'A schedule was proposed.',
				icon: '/icons/icon-192.png',
				badge: '/icons/icon-192.png',
				data: { type: 'schedule_proposed', scheduleId: 55 },
				tag: 'schedule_proposed',
				renotify: true
			})
		);
	});

	it('uses text payload when push JSON is a primitive value', async () => {
		const pushHandler = getHandler('push');
		const event = createWaitableEvent({
			data: {
				json: () => 'plain string payload',
				text: () => 'plain string payload'
			}
		});

		pushHandler(event);
		await event.flush();

		expect(showNotification).toHaveBeenCalledWith('Tandem', expect.objectContaining({ body: 'plain string payload' }));
	});

	it('falls back to push text payload when JSON parsing fails', async () => {
		const pushHandler = getHandler('push');
		const event = createWaitableEvent({
			data: {
				json: () => {
					throw new Error('invalid json');
				},
				text: () => 'plain body'
			}
		});

		pushHandler(event);
		await event.flush();

		expect(showNotification).toHaveBeenCalledWith('Tandem', expect.objectContaining({ body: 'plain body' }));
	});

	it('routes notification clicks with schedule IDs to /requests', async () => {
		const clickHandler = getHandler('notificationclick');
		matchAll.mockResolvedValueOnce([]);
		const close = vi.fn();

		const event = createWaitableEvent({
			notification: {
				data: { scheduleId: 12 },
				close
			}
		});
		clickHandler(event);
		await event.flush();

		expect(close).toHaveBeenCalledTimes(1);
		expect(openWindow).toHaveBeenCalledWith('/requests');
	});

	it('focuses existing app client on notification click', async () => {
		const clickHandler = getHandler('notificationclick');
		matchAll.mockResolvedValueOnce([
			{
				url: 'http://localhost/activities',
				navigate,
				focus
			}
		]);

		const event = createWaitableEvent({
			notification: {
				data: { tab: 'activities' },
				close: vi.fn()
			}
		});
		clickHandler(event);
		await event.flush();

		expect(navigate).toHaveBeenCalledWith('/activities');
		expect(focus).toHaveBeenCalledTimes(1);
		expect(openWindow).not.toHaveBeenCalled();
	});

	it('opens root page for generic notification clicks', async () => {
		const clickHandler = getHandler('notificationclick');
		matchAll.mockResolvedValueOnce([]);

		const event = createWaitableEvent({
			notification: {
				data: {},
				close: vi.fn()
			}
		});
		clickHandler(event);
		await event.flush();

		expect(openWindow).toHaveBeenCalledWith('/');
	});

	it('ignores lookalike-origin clients on notification clicks', async () => {
		const clickHandler = getHandler('notificationclick');
		matchAll.mockResolvedValueOnce([
			{
				url: 'http://localhost.evil.test/requests',
				navigate,
				focus
			}
		]);

		const event = createWaitableEvent({
			notification: {
				data: { scheduleId: 77 },
				close: vi.fn()
			}
		});
		clickHandler(event);
		await event.flush();

		expect(focus).not.toHaveBeenCalled();
		expect(openWindow).toHaveBeenCalledWith('/requests');
	});

	it('focuses client without navigate capability', async () => {
		const clickHandler = getHandler('notificationclick');
		matchAll.mockResolvedValueOnce([
			{
				url: 'http://localhost/requests',
				focus
			}
		]);

		const event = createWaitableEvent({
			notification: {
				data: {},
				close: vi.fn()
			}
		});
		clickHandler(event);
		await event.flush();

		expect(focus).toHaveBeenCalledTimes(1);
		expect(openWindow).not.toHaveBeenCalled();
	});
});
