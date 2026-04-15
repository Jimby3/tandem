# Tandem Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix three independent issues: server-side Plex thumbnail proxy for cross-device image loading, CSS overflow fix on the datetime picker, and update seed accounts to jimmy/jenna.

**Architecture:** Three independent changes — a new SvelteKit API route that proxies Plex images server-side (keeping the token off the client), a one-line Tailwind fix on the datetime input, and updated seed credentials. No shared state between tasks.

**Tech Stack:** SvelteKit, TypeScript, Vitest, Tailwind CSS, Node fetch

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `src/routes/api/plex/thumb/+server.ts` | Create | Proxy route — fetches Plex image server-side, streams back to client |
| `src/lib/server/routes/plex-thumb-route.test.ts` | Create | Unit tests for the proxy route |
| `src/lib/server/services/plex.ts` | Modify | `buildThumbUrl()` returns `/api/plex/thumb?path=...` instead of direct Plex URL |
| `src/routes/(app)/activities/[id]/+page.svelte` | Modify | Add `max-w-full` to datetime-local input |
| `scripts/seed-users.ts` | Modify | Update `LOCAL_SEED_USERS` to jimmy/4233 + jenna/6464 |
| `src/lib/server/db/seed-users.test.ts` | Modify | Update test assertions to match jimmy/jenna |

---

## Task 1: Plex proxy route — tests first

**Files:**
- Create: `src/lib/server/routes/plex-thumb-route.test.ts`
- Create: `src/routes/api/plex/thumb/+server.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/server/routes/plex-thumb-route.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	fetch: vi.fn(),
	env: { PLEX_URL: 'http://localhost:32400', PLEX_TOKEN: 'testtoken' }
}));

vi.mock('$env/dynamic/private', () => ({ env: mocks.env }));
vi.stubGlobal('fetch', mocks.fetch);

const { GET } = await import('../../../routes/api/plex/thumb/+server.js');

beforeEach(() => {
	mocks.fetch.mockReset();
	mocks.env.PLEX_URL = 'http://localhost:32400';
	mocks.env.PLEX_TOKEN = 'testtoken';
});

function makeRequest(path: string | null) {
	const url = new URL('http://localhost/api/plex/thumb');
	if (path !== null) url.searchParams.set('path', path);
	return new Request(url.toString());
}

describe('GET /api/plex/thumb', () => {
	it('returns 401 when user is not authenticated', async () => {
		const res = await GET({
			locals: { user: null },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);
		expect(res.status).toBe(401);
		await expect(res.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('returns 400 when path param is missing', async () => {
		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb')
		} as never);
		expect(res.status).toBe(400);
		await expect(res.json()).resolves.toEqual({ error: 'Missing or invalid path' });
	});

	it('returns 400 when path does not start with /', async () => {
		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=library/metadata/1/thumb')
		} as never);
		expect(res.status).toBe(400);
		await expect(res.json()).resolves.toEqual({ error: 'Missing or invalid path' });
	});

	it('fetches from Plex and streams the response', async () => {
		const imageBody = new Uint8Array([1, 2, 3]);
		mocks.fetch.mockResolvedValueOnce(
			new Response(imageBody, {
				status: 200,
				headers: { 'Content-Type': 'image/jpeg' }
			})
		);

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(mocks.fetch).toHaveBeenCalledWith(
			'http://localhost:32400/library/metadata/1/thumb?X-Plex-Token=testtoken',
			expect.objectContaining({ headers: expect.objectContaining({ Accept: 'image/*' }) })
		);
		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Type')).toBe('image/jpeg');
	});

	it('returns 502 when Plex returns a non-OK status', async () => {
		mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(res.status).toBe(502);
		await expect(res.json()).resolves.toEqual({ error: 'Plex returned 404' });
	});

	it('returns 502 when fetch throws (Plex unreachable)', async () => {
		mocks.fetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(res.status).toBe(502);
		await expect(res.json()).resolves.toEqual({ error: 'Plex unavailable' });
	});
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd /home/jimby/tandem
npx vitest run src/lib/server/routes/plex-thumb-route.test.ts
```

Expected: all tests fail with import errors (file doesn't exist yet).

- [ ] **Step 3: Create the proxy route**

Create `src/routes/api/plex/thumb/+server.ts`:

```ts
import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const path = url.searchParams.get('path');
	if (!path || !path.startsWith('/')) {
		return json({ error: 'Missing or invalid path' }, { status: 400 });
	}

	const plexUrl = env.PLEX_URL?.trim().replace(/\/+$/, '') ?? '';
	const plexToken = env.PLEX_TOKEN?.trim() ?? '';
	const targetUrl = `${plexUrl}${path}?X-Plex-Token=${encodeURIComponent(plexToken)}`;

	try {
		const upstream = await fetch(targetUrl, { headers: { Accept: 'image/*' } });
		if (!upstream.ok) {
			return json({ error: `Plex returned ${upstream.status}` }, { status: 502 });
		}
		const contentType = upstream.headers.get('Content-Type') ?? 'application/octet-stream';
		return new Response(upstream.body, {
			status: 200,
			headers: { 'Content-Type': contentType }
		});
	} catch {
		return json({ error: 'Plex unavailable' }, { status: 502 });
	}
};
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run src/lib/server/routes/plex-thumb-route.test.ts
```

Expected: all 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/routes/api/plex/thumb/+server.ts src/lib/server/routes/plex-thumb-route.test.ts
git commit -m "feat: add server-side Plex thumbnail proxy route"
```

---

## Task 2: Point buildThumbUrl at the proxy

**Files:**
- Modify: `src/lib/server/services/plex.ts:58-64`

- [ ] **Step 1: Update `buildThumbUrl`**

In `src/lib/server/services/plex.ts`, replace the `buildThumbUrl` function (lines 58–64):

```ts
// Before
function buildThumbUrl(thumbPath: string | undefined) {
	if (!thumbPath) return '';
	const { url, token } = plexCredentials();
	const base = url.replace(/\/+$/, '');
	const path = thumbPath.startsWith('/') ? thumbPath : `/${thumbPath}`;
	return `${base}${path}?X-Plex-Token=${encodeURIComponent(token)}`;
}
```

```ts
// After
function buildThumbUrl(thumbPath: string | undefined) {
	if (!thumbPath) return '';
	const path = thumbPath.startsWith('/') ? thumbPath : `/${thumbPath}`;
	return `/api/plex/thumb?path=${encodeURIComponent(path)}`;
}
```

- [ ] **Step 2: Run existing Plex tests**

```bash
npx vitest run src/lib/server/services/plex.test.ts
```

Expected: all tests pass (they mock `fetch` so they don't hit real Plex).

- [ ] **Step 3: Commit**

```bash
git add src/lib/server/services/plex.ts
git commit -m "feat: route Plex thumbnails through server-side proxy"
```

---

## Task 3: Fix datetime picker overflow

**Files:**
- Modify: `src/routes/(app)/activities/[id]/+page.svelte:239`

- [ ] **Step 1: Add `max-w-full` to the datetime input**

In `src/routes/(app)/activities/[id]/+page.svelte`, find the datetime-local input (around line 239) and add `max-w-full`:

```svelte
<!-- Before -->
<input
	id="activity-proposed-time"
	class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
	type="datetime-local"
	bind:value={proposedTime}
	disabled={submittingProposal}
/>
```

```svelte
<!-- After -->
<input
	id="activity-proposed-time"
	class="w-full max-w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
	type="datetime-local"
	bind:value={proposedTime}
	disabled={submittingProposal}
/>
```

- [ ] **Step 2: Run the full test suite to check for regressions**

```bash
npx vitest run
```

Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
git add src/routes/(app)/activities/[id]/+page.svelte
git commit -m "fix: prevent datetime-local input from overflowing on small screens"
```

---

## Task 4: Update seed accounts to jimmy/jenna

**Files:**
- Modify: `scripts/seed-users.ts:6-9`
- Modify: `src/lib/server/db/seed-users.test.ts`

- [ ] **Step 1: Update `LOCAL_SEED_USERS` in the seed script**

In `scripts/seed-users.ts`, replace lines 6–9:

```ts
// Before
export const LOCAL_SEED_USERS = [
	{ username: 'alice', pin: '1234' },
	{ username: 'bob', pin: '5678' }
] as const;
```

```ts
// After
export const LOCAL_SEED_USERS = [
	{ username: 'jimmy', pin: '4233' },
	{ username: 'jenna', pin: '6464' }
] as const;
```

- [ ] **Step 2: Update the tests**

In `src/lib/server/db/seed-users.test.ts`, replace every reference to alice/bob/1234/5678 with jimmy/jenna/4233/6464:

Line 6–9 (the "defines the expected local users" assertion):
```ts
// Before
expect(LOCAL_SEED_USERS).toEqual([
	{ username: 'alice', pin: '1234' },
	{ username: 'bob', pin: '5678' }
]);
```
```ts
// After
expect(LOCAL_SEED_USERS).toEqual([
	{ username: 'jimmy', pin: '4233' },
	{ username: 'jenna', pin: '6464' }
]);
```

Lines 52–53 (upserts test assertions):
```ts
// Before
expect(usersByName.get('alice')).toMatchObject({ username: 'alice', pin_hash: 'hash:1234' });
expect(usersByName.get('bob')).toMatchObject({ username: 'bob', pin_hash: 'hash:5678' });
```
```ts
// After
expect(usersByName.get('jimmy')).toMatchObject({ username: 'jimmy', pin_hash: 'hash:4233' });
expect(usersByName.get('jenna')).toMatchObject({ username: 'jenna', pin_hash: 'hash:6464' });
```

Lines 69–71 (conflict fallback test — hardcoded `'alice'` username check):
```ts
// Before
if (username === 'alice') {
	return { rows: [] };
}
return { rows: [{ id: 2, username }] };
```
```ts
// After
if (username === 'jimmy') {
	return { rows: [] };
}
return { rows: [{ id: 2, username }] };
```

Lines 85–89 (conflict fallback return value assertion):
```ts
// Before
expect(users).toEqual([
	{ id: 1, username: 'alice' },
	{ id: 2, username: 'bob' }
]);
expect(query).toHaveBeenCalledWith('SELECT id, username FROM users WHERE username = $1', ['alice']);
```
```ts
// After
expect(users).toEqual([
	{ id: 1, username: 'jimmy' },
	{ id: 2, username: 'jenna' }
]);
expect(query).toHaveBeenCalledWith('SELECT id, username FROM users WHERE username = $1', ['jimmy']);
```

- [ ] **Step 3: Run seed-users tests**

```bash
npx vitest run src/lib/server/db/seed-users.test.ts
```

Expected: all tests pass.

- [ ] **Step 4: Run the seed script to create the accounts**

```bash
npm run db:seed
```

Expected output:
```
Seeded users: jimmy, jenna
```

- [ ] **Step 5: Commit**

```bash
git add scripts/seed-users.ts src/lib/server/db/seed-users.test.ts
git commit -m "feat: update seed accounts to jimmy/jenna"
```

---

## Final check

- [ ] **Run the full test suite**

```bash
npx vitest run
```

Expected: all tests pass.
