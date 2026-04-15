# Multi-Tag Filter Design

## Goal

Allow users to filter activities by multiple tags simultaneously. Selected tags use AND semantics — only activities that have all selected tags are shown.

## API Shape

Repeated `tag` query param: `?tag=food&tag=date-night`

- Backward compatible: `?tag=foo` (single tag) still works
- Parsed with `url.searchParams.getAll('tag')`
- Empty array = no tag filter applied

## Changes

### `src/lib/types.ts`

`ActivityFilters.tag?: string` → `ActivityFilters.tags?: string[]`

### `src/routes/api/activities/+server.ts`

- Zod schema: `tags: z.array(z.string().min(1)).optional()`
- Parsing: `url.searchParams.getAll('tag')` (returns `string[]`, empty array if absent)
- Pass array directly to `getActivities`

### `src/lib/server/services/activities.ts`

Replace single-tag `EXISTS` check with a count-based AND query:

```sql
(SELECT COUNT(DISTINCT ft.name)
 FROM activity_tags fat
 JOIN tags ft ON ft.id = fat.tag_id
 WHERE fat.activity_id = a.id
   AND ft.name = ANY($N::text[])
) = $M
```

Where `$N` is the normalized tags array and `$M` is its length. Both are bound as separate parameters.

### `src/lib/stores/activities.ts`

`buildActivitiesUrl`: for array values, use `query.append(key, v)` per element instead of `query.set(key, value)`.

### `src/lib/components/FilterBar.svelte`

- `normalizedFilters.tags: string[]` (replaces single `tag`)
- Remove free-text tag input
- `toggleTag` adds/removes from array
- `chipClass` checks `tags.includes(tag)`
- `clearFilters` resets `tags` to `[]`
- `normalizeFilters` maps legacy `tag` string to `[tag]` for backward compat

## Out of Scope

- OR semantics
- Tag search/autocomplete input
- Tag ordering
