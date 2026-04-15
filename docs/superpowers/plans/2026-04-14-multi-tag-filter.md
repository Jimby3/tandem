# Multi-Tag Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to filter activities by multiple tags simultaneously using AND semantics (activity must have all selected tags).

**Architecture:** Change `ActivityFilters.tag: string` to `ActivityFilters.tags: string[]` end-to-end — types, service SQL, API route, client store, and FilterBar UI. API uses repeated `?tag=foo&tag=bar` query params (backward compatible with single `?tag=foo`). SQL uses a count-based AND subquery.

**Tech Stack:** TypeScript, SvelteKit, PostgreSQL (pg), Zod, Vitest

---

## Files

| File | Change |
|---|---|
| `src/lib/types.ts` | `tag?: string` → `tags?: string[]` in `ActivityFilters` |
| `src/lib/server/services/activities.ts` | Update `getActivities` SQL to AND-match multiple tags |
| `src/lib/server/services/activities.test.ts` | Update `tag:` filter test; add multi-tag AND test |
| `src/routes/api/activities/+server.ts` | Update Zod schema + parsing to `tags: string[]` |
| `src/lib/server/routes/activities-routes.test.ts` | Update tag filter assertion; add multi-tag route test |
| `src/lib/stores/activities.ts` | Update `buildActivitiesUrl` to `append` per tag |
| `src/lib/stores/activities.test.ts` | Update `tag:` filter test; add multi-tag URL test |
| `src/lib/components/FilterBar.svelte` | Multi-select chips, remove text input |

---

## Task 1: Update `ActivityFilters` type

**Files:**
- Modify: `src/lib/types.ts`

- [ ] **Step 1: Change the type**

In `src/lib/types.ts`, find the `ActivityFilters` interface (line ~67) and change:

```ts
export interface ActivityFilters {
	effort_level?: EffortLevel;
	location_type?: LocationType;
	status?: ActivityStatus;
	tags?: string[];
}
```

(Remove `tag?: string`, add `tags?: string[]`.)

- [ ] **Step 2: Run type check to see what breaks**

```bash
npm run check 2>&1 | head -60
```

Expected: TypeScript errors in `activities.ts` (service), `+server.ts` (route), `stores/activities.ts`, and `FilterBar.svelte` — these are all fixed in subsequent tasks.

- [ ] **Step 3: Commit**

```bash
git add src/lib/types.ts
git commit -m "refactor: rename ActivityFilters.tag to tags array"
```

---

## Task 2: Update activities service SQL

**Files:**
- Modify: `src/lib/server/services/activities.ts`
- Modify: `src/lib/server/services/activities.test.ts`

- [ ] **Step 1: Update the existing single-tag filter test**

In `src/lib/server/services/activities.test.ts`, find the test `'getActivities supports effort/location/status/tag filters'` (line ~139). Change:

```ts
const tagFiltered = await getActivities({ tag: outdoorsTag });
```

to:

```ts
const tagFiltered = await getActivities({ tags: [outdoorsTag] });
```

- [ ] **Step 2: Add a multi-tag AND filter test**

After the existing filter test, add a new `it` block inside the `describe('activities service', ...)`:

```ts
it('getActivities filters by multiple tags with AND semantics', async () => {
  const userId = await createUser(`${TEST_PREFIX}-multitag`);
  const tagA = `${TEST_PREFIX}-alpha`;
  const tagB = `${TEST_PREFIX}-beta`;

  await createActivity({
    title: `${TEST_PREFIX}-both`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: [tagA, tagB]
  });
  await createActivity({
    title: `${TEST_PREFIX}-only-a`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: [tagA]
  });
  await createActivity({
    title: `${TEST_PREFIX}-neither`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: []
  });

  const result = await getActivities({ tags: [tagA, tagB] });
  expect(result).toHaveLength(1);
  expect(result[0]?.title).toBe(`${TEST_PREFIX}-both`);
});
```

- [ ] **Step 3: Run the test to confirm it fails**

```bash
ALLOW_DESTRUCTIVE_DB_TESTS=true npm test -- src/lib/server/services/activities.test.ts 2>&1 | tail -20
```

Expected: test fails because `getActivities` doesn't accept `tags` yet.

- [ ] **Step 4: Update `getActivities` in the service**

In `src/lib/server/services/activities.ts`, replace the tag filter block (around line 233–244):

```ts
// OLD:
if (filters.tag) {
  values.push(normalizeTagName(filters.tag));
  conditions.push(
    `EXISTS (
      SELECT 1
      FROM activity_tags fat
      JOIN tags ft ON ft.id = fat.tag_id
      WHERE fat.activity_id = a.id
        AND ft.name = $${values.length}
    )`
  );
}
```

with:

```ts
// NEW:
if (filters.tags && filters.tags.length > 0) {
  const normalizedTags = filters.tags.map(normalizeTagName).filter((t) => t.length > 0);
  if (normalizedTags.length > 0) {
    values.push(normalizedTags);
    const arrayIdx = values.length;
    values.push(normalizedTags.length);
    const countIdx = values.length;
    conditions.push(
      `(SELECT COUNT(DISTINCT ft.name)
          FROM activity_tags fat
          JOIN tags ft ON ft.id = fat.tag_id
          WHERE fat.activity_id = a.id
            AND ft.name = ANY($${arrayIdx}::text[])
        ) = $${countIdx}`
    );
  }
}
```

- [ ] **Step 5: Run the tests to confirm they pass**

```bash
ALLOW_DESTRUCTIVE_DB_TESTS=true npm test -- src/lib/server/services/activities.test.ts 2>&1 | tail -20
```

Expected: all tests in `activities.test.ts` pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/server/services/activities.ts src/lib/server/services/activities.test.ts
git commit -m "feat: update getActivities to filter by multiple tags with AND semantics"
```

---

## Task 3: Update the API route

**Files:**
- Modify: `src/routes/api/activities/+server.ts`
- Modify: `src/lib/server/routes/activities-routes.test.ts`

- [ ] **Step 1: Update the existing route test**

In `src/lib/server/routes/activities-routes.test.ts`, find the test `'GET /api/activities maps alias filters to ActivityFilters and returns activities'` (line ~65).

Change the `expect(mocks.getActivities).toHaveBeenCalledWith(...)` assertion from:

```ts
expect(mocks.getActivities).toHaveBeenCalledWith({
  effort_level: 'high',
  location_type: 'home',
  status: 'ready',
  tag: 'fun'
});
```

to:

```ts
expect(mocks.getActivities).toHaveBeenCalledWith({
  effort_level: 'high',
  location_type: 'home',
  status: 'ready',
  tags: ['fun']
});
```

- [ ] **Step 2: Add a multi-tag route test**

After the existing single-tag test, add inside `describe('activities routes', ...)`:

```ts
it('GET /api/activities passes multiple tag params as tags array', async () => {
  mocks.getActivities.mockResolvedValue([]);

  const response = await getActivitiesRoute({
    locals: { user: { id: 7, username: 'alice' } },
    url: new URL('http://localhost/api/activities?tag=food&tag=outdoor')
  } as never);

  expect(response.status).toBe(200);
  expect(mocks.getActivities).toHaveBeenCalledWith(
    expect.objectContaining({ tags: ['food', 'outdoor'] })
  );
});
```

- [ ] **Step 3: Run the tests to confirm they fail**

```bash
npm test -- src/lib/server/routes/activities-routes.test.ts 2>&1 | tail -20
```

Expected: the updated single-tag test and new multi-tag test fail.

- [ ] **Step 4: Update the route handler**

In `src/routes/api/activities/+server.ts`, replace the `activityFiltersSchema` and the GET parsing:

```ts
const activityFiltersSchema = z.object({
  effort_level: effortLevelSchema.optional(),
  location_type: locationTypeSchema.optional(),
  status: activityStatusSchema.optional(),
  tags: z.array(z.string().min(1)).optional()
});
```

Replace the GET handler's filter parsing block:

```ts
const parsedFilters = activityFiltersSchema.safeParse({
  effort_level: getFirstDefined([
    url.searchParams.get('effort_level'),
    url.searchParams.get('effortLevel'),
    url.searchParams.get('effort')
  ]),
  location_type: getFirstDefined([
    url.searchParams.get('location_type'),
    url.searchParams.get('locationType'),
    url.searchParams.get('location')
  ]),
  status: getFirstDefined([url.searchParams.get('status'), url.searchParams.get('activity_status')]),
  tags: url.searchParams.getAll('tag').filter((t) => t.length > 0)
});
```

(Remove `getFirstDefined` for tags; use `getAll('tag')` instead. The `getFirstDefined` helper stays — it's still used for effort/location/status.)

- [ ] **Step 5: Run the tests to confirm they pass**

```bash
npm test -- src/lib/server/routes/activities-routes.test.ts 2>&1 | tail -20
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/routes/api/activities/+server.ts src/lib/server/routes/activities-routes.test.ts
git commit -m "feat: update activities API route to accept multiple tag params"
```

---

## Task 4: Update activities store

**Files:**
- Modify: `src/lib/stores/activities.ts`
- Modify: `src/lib/stores/activities.test.ts`

- [ ] **Step 1: Update the existing filter URL test**

In `src/lib/stores/activities.test.ts`, find the test `'applies query filters to fetch requests'` (line ~67). Change the `filters` object:

```ts
const filters: ActivityFilters = {
  effort_level: 'high',
  location_type: 'out',
  status: 'scheduled',
  tags: ['weekend']
};
```

And change the expected URL:

```ts
expect(fetchMock).toHaveBeenCalledWith(
  '/api/activities?effort_level=high&location_type=out&status=scheduled&tag=weekend'
);
```

- [ ] **Step 2: Add a multi-tag URL test**

After the existing filter test, add inside `describe('activities store', ...)`:

```ts
it('appends multiple tag params for multi-tag filters', async () => {
  const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: vi.fn().mockResolvedValueOnce({ activities: [] })
  });

  await store.fetch({ tags: ['food', 'outdoor'] });

  const calledUrl = fetchMock.mock.calls[0]?.[0] as string;
  const params = new URL(calledUrl, 'http://localhost').searchParams;
  expect(params.getAll('tag')).toEqual(['food', 'outdoor']);
});
```

- [ ] **Step 3: Run the tests to confirm they fail**

```bash
npm test -- src/lib/stores/activities.test.ts 2>&1 | tail -20
```

Expected: the updated filter test and new multi-tag test fail.

- [ ] **Step 4: Update `buildActivitiesUrl` in the store**

In `src/lib/stores/activities.ts`, replace `buildActivitiesUrl`:

```ts
function buildActivitiesUrl(filters?: ActivityFilters) {
  if (!filters) {
    return '/api/activities';
  }

  const query = new URLSearchParams();
  const { tags, ...rest } = filters;

  for (const [key, value] of Object.entries(rest)) {
    if (value !== undefined) {
      query.set(key, value as string);
    }
  }

  if (tags && tags.length > 0) {
    for (const tag of tags) {
      query.append('tag', tag);
    }
  }

  const search = query.toString();
  return search ? `/api/activities?${search}` : '/api/activities';
}
```

- [ ] **Step 5: Run the tests to confirm they pass**

```bash
npm test -- src/lib/stores/activities.test.ts 2>&1 | tail -20
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/stores/activities.ts src/lib/stores/activities.test.ts
git commit -m "feat: update activities store to build multi-tag query params"
```

---

## Task 5: Update FilterBar component

**Files:**
- Modify: `src/lib/components/FilterBar.svelte`

No unit test for the component — verified manually.

- [ ] **Step 1: Rewrite the component**

Replace the entire contents of `src/lib/components/FilterBar.svelte` with:

```svelte
<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { ActivityFilters, ActivityStatus, EffortLevel, LocationType } from '$lib/types.js';

	type LegacyFilters = {
		effort?: EffortLevel;
		location?: LocationType;
	};

	type FilterValue = Partial<ActivityFilters> & LegacyFilters;

	const dispatch = createEventDispatcher<{
		change: ActivityFilters;
	}>();

	export let filters: FilterValue = {};
	export let availableTags: string[] = [];

	const efforts: Array<EffortLevel | undefined> = [undefined, 'low', 'medium', 'high'];
	const locations: Array<LocationType | undefined> = [undefined, 'home', 'out'];
	const statuses: Array<ActivityStatus | undefined> = [
		undefined,
		'scoring',
		'ready',
		'scheduled',
		'done',
		'archived'
	];

	let normalizedFilters: ActivityFilters = {};

	$: normalizedFilters = normalizeFilters(filters);

	function normalizeFilters(value: FilterValue): ActivityFilters {
		return {
			effort_level: value.effort_level ?? value.effort,
			location_type: value.location_type ?? value.location,
			status: value.status,
			tags: value.tags ?? []
		};
	}

	function emitFilter(next: Partial<ActivityFilters>) {
		dispatch('change', {
			...normalizedFilters,
			...next
		});
	}

	function clearFilters() {
		dispatch('change', {});
	}

	function toggleTag(tag: string) {
		const current = normalizedFilters.tags ?? [];
		const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
		emitFilter({ tags: next });
	}

	function chipClass(active: boolean) {
		return active
			? 'border-warm-300 bg-warm-500 text-stone-950'
			: 'border-stone-700 bg-stone-900 text-stone-200 hover:border-warm-400 hover:text-warm-200';
	}
</script>

<section class="card space-y-4">
	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Effort</p>
		<div class="flex flex-wrap gap-2">
			{#each efforts as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm transition ${chipClass(normalizedFilters.effort_level === option)}`}
					on:click={() => emitFilter({ effort_level: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Location</p>
		<div class="flex flex-wrap gap-2">
			{#each locations as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm transition ${chipClass(normalizedFilters.location_type === option)}`}
					on:click={() => emitFilter({ location_type: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Status</p>
		<div class="flex flex-wrap gap-2">
			{#each statuses as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm capitalize transition ${chipClass(normalizedFilters.status === option)}`}
					on:click={() => emitFilter({ status: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	{#if availableTags.length > 0}
		<div class="space-y-2">
			<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Tags</p>
			<div class="flex flex-wrap gap-2">
				{#each availableTags as tag}
					<button
						type="button"
						class={`rounded-full border px-3 py-1 text-sm transition ${chipClass((normalizedFilters.tags ?? []).includes(tag))}`}
						on:click={() => toggleTag(tag)}
					>
						{tag}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div>
		<button class="btn-ghost text-sm" type="button" on:click={clearFilters}>
			Clear filters
		</button>
	</div>
</section>
```

- [ ] **Step 2: Run type check**

```bash
npm run check 2>&1 | grep -i error | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/FilterBar.svelte
git commit -m "feat: update FilterBar to support multi-tag selection"
```

---

## Task 6: Full test run and README update

- [ ] **Step 1: Run all tests**

```bash
npm test 2>&1 | tail -30
```

Expected: all tests pass.

- [ ] **Step 2: Remove the item from the README backlog**

In `README.md`, delete this line from `### Incomplete / Next Up`:

```
- **FilterBar — multi-tag filter** — currently filters by one tag at a time; should support selecting multiple tags
```

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: mark multi-tag filter as complete"
```
