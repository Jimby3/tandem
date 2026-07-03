<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type {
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
		| 'is_repeatable'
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
		is_repeatable: boolean;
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

	const effortOptions: { value: EffortLevel; label: string }[] = [
		{ value: 'low', label: 'Low' },
		{ value: 'medium', label: 'Medium' },
		{ value: 'high', label: 'High' }
	];

	let title = '';
	let description = '';
	let effort_level: EffortLevel = 'medium';
	let location_type: LocationType = 'home';
	let is_repeatable = true;
	let duration_minutes = '';
	let photo_url = '';
	let scheduled_for = '';
	let selectedTags: string[] = [];
	let customTagInput = '';

	$: title = value.title ?? '';
	$: description = value.description ?? '';
	$: effort_level = value.effort_level ?? value.effort ?? 'medium';
	$: location_type = value.location_type ?? value.location ?? 'home';
	$: is_repeatable = value.is_repeatable ?? true;
	$: duration_minutes = value.duration_minutes ? `${value.duration_minutes}` : '';
	$: photo_url = value.photo_url ?? '';
	$: scheduled_for = toLocalDatetimeInput(value.scheduled_for);
	$: selectedTags = normalizeTags(value.tags ?? value.tag);

	// Tags not in the user's existing list that are available to add
	$: suggestedTags = availableTags.filter(
		(t) => !selectedTags.includes(t.trim().toLowerCase())
	);

	function normalizeTags(tags: string[] | string | undefined): string[] {
		if (!tags) return [];
		if (Array.isArray(tags)) return tags.map((t) => t.trim().toLowerCase()).filter(Boolean);
		return [...new Set(tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];
	}

	function addTag(tag: string) {
		const t = tag.trim().toLowerCase();
		if (!t || selectedTags.includes(t)) return;
		selectedTags = [...selectedTags, t];
	}

	function removeTag(tag: string) {
		selectedTags = selectedTags.filter((t) => t !== tag);
	}

	function handleCustomTagKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ',') {
			event.preventDefault();
			addTag(customTagInput);
			customTagInput = '';
		}
	}

	function handleCustomTagBlur() {
		if (customTagInput.trim()) {
			addTag(customTagInput);
			customTagInput = '';
		}
	}

	function toLocalDatetimeInput(date: Date | string | null | undefined) {
		if (!date) return '';
		const parsed = typeof date === 'string' ? new Date(date) : date;
		if (Number.isNaN(parsed.getTime())) return '';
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
			is_repeatable,
			duration_minutes: duration_minutes.trim().length > 0 ? Number(duration_minutes) : null,
			photo_url: photo_url.trim().length > 0 ? photo_url.trim() : null,
			scheduled_for: scheduled_for.trim().length > 0 ? scheduled_for : null,
			tags: selectedTags
		});
	}
</script>

<form class="card space-y-5" on:submit={handleSubmit}>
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

	<!-- Location toggle -->
	<div class="space-y-1">
		<span class="text-sm text-stone-300">Location</span>
		<div class="grid grid-cols-2 gap-2">
			<button
				type="button"
				class="rounded-xl border px-3 py-2.5 text-sm font-medium transition"
				class:border-warm-400={location_type === 'home'}
				class:text-warm-300={location_type === 'home'}
				class:bg-warm-500={location_type === 'home'}
				class:bg-opacity-10={location_type === 'home'}
				class:border-stone-700={location_type !== 'home'}
				class:text-stone-400={location_type !== 'home'}
				on:click={() => (location_type = 'home')}
			>
				🏠 Home
			</button>
			<button
				type="button"
				class="rounded-xl border px-3 py-2.5 text-sm font-medium transition"
				class:border-warm-400={location_type === 'out'}
				class:text-warm-300={location_type === 'out'}
				class:bg-warm-500={location_type === 'out'}
				class:bg-opacity-10={location_type === 'out'}
				class:border-stone-700={location_type !== 'out'}
				class:text-stone-400={location_type !== 'out'}
				on:click={() => (location_type = 'out')}
			>
				📍 Out
			</button>
		</div>
	</div>

	<!-- Effort toggle -->
	<div class="space-y-1">
		<span class="text-sm text-stone-300">Effort</span>
		<div class="grid grid-cols-3 gap-2">
			{#each effortOptions as opt}
				<button
					type="button"
					class="rounded-xl border px-3 py-2.5 text-sm font-medium transition"
					class:border-warm-400={effort_level === opt.value}
					class:text-warm-300={effort_level === opt.value}
					class:bg-warm-500={effort_level === opt.value}
					class:bg-opacity-10={effort_level === opt.value}
					class:border-stone-700={effort_level !== opt.value}
					class:text-stone-400={effort_level !== opt.value}
					on:click={() => (effort_level = opt.value)}
				>
					{opt.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<label class="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-stone-700 bg-stone-900/40 px-3 py-2">
			<div class="space-y-0.5">
				<span class="text-sm text-stone-200">Repeatable activity</span>
				<p class="text-xs text-stone-500">Keep this available after completion.</p>
			</div>
			<input type="checkbox" class="h-5 w-5 accent-warm-500" bind:checked={is_repeatable} />
		</label>
		{#if !is_repeatable}
			<p class="text-xs text-stone-500">One-time activities stop resurfacing after completion.</p>
		{/if}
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

	<!-- Tags chip picker -->
	<div class="space-y-2">
		<span class="text-sm text-stone-300">Tags</span>

		<!-- Selected tags as chips -->
		{#if selectedTags.length > 0}
			<div class="flex flex-wrap gap-1.5">
				{#each selectedTags as tag}
					<span class="flex items-center gap-1 rounded-full bg-warm-500/20 px-2.5 py-1 text-xs font-medium text-warm-300">
						{tag}
						<button
							type="button"
							class="ml-0.5 text-warm-400 hover:text-warm-200"
							on:click={() => removeTag(tag)}
							aria-label="Remove {tag}"
						>×</button>
					</span>
				{/each}
			</div>
		{/if}

		<!-- Available tag suggestions -->
		{#if suggestedTags.length > 0}
			<div class="flex flex-wrap gap-1.5">
				{#each suggestedTags as tag}
					<button
						type="button"
						class="rounded-full border border-stone-700 px-2.5 py-1 text-xs text-stone-400 transition hover:border-warm-400 hover:text-warm-300"
						on:click={() => addTag(tag)}
					>
						+ {tag}
					</button>
				{/each}
			</div>
		{/if}

		<!-- Custom tag input -->
		<input
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-warm-400 focus:outline-none"
			type="text"
			bind:value={customTagInput}
			placeholder="Type a new tag, press Enter"
			on:keydown={handleCustomTagKeydown}
			on:blur={handleCustomTagBlur}
		/>
	</div>

	<div class="flex flex-wrap gap-2 pt-1">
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
