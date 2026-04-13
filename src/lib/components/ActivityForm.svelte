<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type {
		ActivityStatus,
		CreateActivityInput,
		EffortLevel,
		LocationType,
		UpdateActivityInput
	} from '$lib/types.js';

	type LegacyActivityShape = {
		effort?: EffortLevel;
		location?: LocationType;
		tag?: string;
		tags?: string[] | string;
	};

	type ActivityFormData = Pick<
		CreateActivityInput & UpdateActivityInput,
		| 'title'
		| 'description'
		| 'effort_level'
		| 'location_type'
		| 'status'
		| 'duration_minutes'
		| 'photo_url'
		| 'scheduled_for'
		| 'tags'
	> &
		LegacyActivityShape;

	type ActivitySubmitPayload = {
		title: string;
		description: string | null;
		effort_level: EffortLevel;
		location_type: LocationType;
		status: ActivityStatus;
		duration_minutes: number | null;
		photo_url: string | null;
		scheduled_for: string | null;
		tags: string[];
	};

	const dispatch = createEventDispatcher<{
		submit: ActivitySubmitPayload;
		cancel: undefined;
	}>();

	export let value: Partial<ActivityFormData> = {};
	export let availableTags: string[] = [];
	export let submitLabel = 'Save activity';
	export let busy = false;
	export let showCancel = false;

	const effortOptions: EffortLevel[] = ['low', 'medium', 'high'];
	const locationOptions: LocationType[] = ['home', 'out'];
	const statusOptions: ActivityStatus[] = ['scoring', 'ready', 'scheduled', 'done', 'archived'];

	let title = '';
	let description = '';
	let effort_level: EffortLevel = 'medium';
	let location_type: LocationType = 'home';
	let status: ActivityStatus = 'scoring';
	let duration_minutes = '';
	let photo_url = '';
	let scheduled_for = '';
	let tagsText = '';
	let existingTags: string[] = [];

	$: title = value.title ?? '';
	$: description = value.description ?? '';
	$: effort_level = value.effort_level ?? value.effort ?? 'medium';
	$: location_type = value.location_type ?? value.location ?? 'home';
	$: status = value.status ?? 'scoring';
	$: duration_minutes = value.duration_minutes ? `${value.duration_minutes}` : '';
	$: photo_url = value.photo_url ?? '';
	$: scheduled_for = toLocalDatetimeInput(value.scheduled_for);
	$: tagsText = toTagsText(value.tags ?? value.tag);
	$: existingTags = normalizeTags(tagsText);

	function toTagsText(tags: string[] | string | undefined) {
		if (!tags) {
			return '';
		}

		if (Array.isArray(tags)) {
			return tags.join(', ');
		}

		return tags;
	}

	function normalizeTags(tags: string) {
		return [...new Set(tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
	}

	function addSuggestedTag(tag: string) {
		const normalizedTag = tag.trim().toLowerCase();
		const existing = normalizeTags(tagsText);
		if (normalizedTag.length === 0 || existing.includes(normalizedTag)) {
			return;
		}

		tagsText = [...existing, normalizedTag].join(', ');
	}

	function toLocalDatetimeInput(date: Date | string | null | undefined) {
		if (!date) {
			return '';
		}

		const parsed = typeof date === 'string' ? new Date(date) : date;
		if (Number.isNaN(parsed.getTime())) {
			return '';
		}

		const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000);
		return local.toISOString().slice(0, 16);
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();

		dispatch('submit', {
			title: title.trim(),
			description: description.trim().length > 0 ? description.trim() : null,
			effort_level,
			location_type,
			status,
			duration_minutes: duration_minutes.trim().length > 0 ? Number(duration_minutes) : null,
			photo_url: photo_url.trim().length > 0 ? photo_url.trim() : null,
			scheduled_for: scheduled_for.trim().length > 0 ? scheduled_for : null,
			tags: normalizeTags(tagsText)
		});
	}
</script>

<form class="card space-y-4" on:submit={handleSubmit}>
	<div class="space-y-1">
		<label class="text-sm text-stone-300" for="activity-title">Title</label>
		<input
			id="activity-title"
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
			type="text"
			bind:value={title}
			maxlength={120}
			required
		/>
	</div>

	<div class="space-y-1">
		<label class="text-sm text-stone-300" for="activity-description">Description</label>
		<textarea
			id="activity-description"
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
			rows={3}
			maxlength={500}
			bind:value={description}
		></textarea>
	</div>

	<div class="grid gap-3 sm:grid-cols-2">
		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="activity-effort">Effort</label>
			<select
				id="activity-effort"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				bind:value={effort_level}
			>
				{#each effortOptions as option}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</div>

		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="activity-location">Location</label>
			<select
				id="activity-location"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				bind:value={location_type}
			>
				{#each locationOptions as option}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</div>
	</div>

	<div class="grid gap-3 sm:grid-cols-2">
		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="activity-status">Status</label>
			<select
				id="activity-status"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				bind:value={status}
			>
				{#each statusOptions as option}
					<option value={option}>{option}</option>
				{/each}
			</select>
		</div>

		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="activity-duration">Duration (minutes)</label>
			<input
				id="activity-duration"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				type="number"
				min={1}
				bind:value={duration_minutes}
			/>
		</div>
	</div>

	<div class="space-y-1">
		<label class="text-sm text-stone-300" for="activity-scheduled">Scheduled for</label>
		<input
			id="activity-scheduled"
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
			type="datetime-local"
			bind:value={scheduled_for}
		/>
	</div>

	<div class="space-y-1">
		<label class="text-sm text-stone-300" for="activity-photo">Photo URL</label>
		<input
			id="activity-photo"
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
			type="url"
			bind:value={photo_url}
			placeholder="https://example.com/photo.jpg"
		/>
	</div>

	<div class="space-y-1">
		<label class="text-sm text-stone-300" for="activity-tags">Tags (comma-separated)</label>
		<input
			id="activity-tags"
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
			type="text"
			bind:value={tagsText}
			placeholder="focus, quick, outdoors"
		/>
		{#if availableTags.length > 0}
			<div class="mt-2 flex flex-wrap gap-2">
				{#each availableTags as tag}
					<button
						type="button"
						class="rounded-full border border-stone-700 px-2.5 py-1 text-xs text-stone-200 transition hover:border-warm-400 hover:text-warm-200"
						on:click={() => addSuggestedTag(tag)}
						disabled={existingTags.includes(tag.trim().toLowerCase())}
					>
						+ {tag}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<div class="flex flex-wrap gap-2">
		<button class="btn-primary" type="submit" disabled={busy}>
			{submitLabel}
		</button>
		{#if showCancel}
			<button class="btn-ghost" type="button" on:click={() => dispatch('cancel')}>
				Cancel
			</button>
		{/if}
	</div>
</form>
