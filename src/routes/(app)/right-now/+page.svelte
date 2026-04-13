<script lang="ts">
	import { goto } from '$app/navigation';
	import { decisionStore } from '$lib/stores/decision.js';

	type RightNowMode = 'activities' | 'watch';
	type WatchType = 'movie' | 'show' | '';

	type PlexMeta = {
		types: Array<'movie' | 'show'>;
		genres: string[];
	};

	let selectedMode: RightNowMode = 'activities';
	let isStarting = false;
	let errorMessage = '';

	// Watch filters
	let plexMeta: PlexMeta | null = null;
	let plexMetaLoading = false;
	let plexMetaError = '';
	let watchType: WatchType = '';
	let watchGenres: string[] = [];
	let watchMaxDuration = '';

	async function loadPlexMeta() {
		if (plexMeta || plexMetaLoading) return;
		plexMetaLoading = true;
		plexMetaError = '';
		try {
			const res = await fetch('/api/decisions/watch-meta');
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				plexMetaError = data.error ?? 'Could not reach Plex';
				return;
			}
			plexMeta = await res.json();
		} catch {
			plexMetaError = 'Could not reach Plex — is it running?';
		} finally {
			plexMetaLoading = false;
		}
	}

	function selectMode(mode: RightNowMode) {
		selectedMode = mode;
		if (mode === 'watch') loadPlexMeta();
	}

	function toggleGenre(genre: string) {
		watchGenres = watchGenres.includes(genre)
			? watchGenres.filter((g) => g !== genre)
			: [...watchGenres, genre];
	}

	async function startSession() {
		isStarting = true;
		errorMessage = '';

		try {
			const filters: Record<string, unknown> = {};
			if (selectedMode === 'watch') {
				if (watchType) filters.type = watchType;
				if (watchGenres.length > 0) filters.genres = watchGenres;
				if (watchMaxDuration) filters.max_duration = Number(watchMaxDuration);
			}
			const session = await decisionStore.startSession(selectedMode, filters);
			await goto(`/right-now/session?id=${session.id}`);
		} catch (error) {
			errorMessage = error instanceof Error && error.message ? error.message : 'Unable to start session.';
		} finally {
			isStarting = false;
		}
	}
</script>

<svelte:head>
	<title>Right Now</title>
</svelte:head>

<section class="mx-auto max-w-lg space-y-4 px-4 pb-24 pt-8">
	<div class="card space-y-1">
		<p class="text-xs font-semibold uppercase tracking-widest text-warm-400">Right Now</p>
		<h1 class="text-2xl font-semibold text-stone-100">What are we doing?</h1>
	</div>

	<!-- Mode picker -->
	<div class="grid grid-cols-2 gap-2">
		<button
			type="button"
			class="card border text-left transition"
			class:border-warm-400={selectedMode === 'activities'}
			class:bg-warm-500={selectedMode === 'activities'}
			class:bg-opacity-10={selectedMode === 'activities'}
			class:border-stone-800={selectedMode !== 'activities'}
			on:click={() => selectMode('activities')}
		>
			<p class="font-medium text-stone-100">Activities</p>
			<p class="text-xs text-stone-400">Pick something to do</p>
		</button>
		<button
			type="button"
			class="card border text-left transition"
			class:border-warm-400={selectedMode === 'watch'}
			class:bg-warm-500={selectedMode === 'watch'}
			class:bg-opacity-10={selectedMode === 'watch'}
			class:border-stone-800={selectedMode !== 'watch'}
			on:click={() => selectMode('watch')}
		>
			<p class="font-medium text-stone-100">Watch</p>
			<p class="text-xs text-stone-400">Pick from your Plex library</p>
		</button>
	</div>

	<!-- Watch filters -->
	{#if selectedMode === 'watch'}
		{#if plexMetaError}
			<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
				{plexMetaError}
			</div>
		{:else if plexMetaLoading}
			<div class="card text-center text-sm text-stone-400">Loading Plex library…</div>
		{:else if plexMeta}
			<div class="card space-y-4">
				<!-- Type -->
				{#if plexMeta.types.length > 0}
					<div class="space-y-2">
						<p class="text-xs font-medium uppercase tracking-wider text-stone-400">Type</p>
						<div class="grid grid-cols-2 gap-2">
							{#each plexMeta.types as type}
								<button
									type="button"
									class="rounded-xl border py-2 text-sm font-medium transition"
									class:border-warm-400={watchType === type}
									class:text-warm-300={watchType === type}
									class:border-stone-700={watchType !== type}
									class:text-stone-400={watchType !== type}
									on:click={() => { watchType = watchType === type ? '' : type; }}
								>
									{type === 'movie' ? 'Movies' : 'Shows'}
								</button>
							{/each}
						</div>
					</div>
				{/if}

				<!-- Genres -->
				{#if plexMeta.genres.length > 0}
					<div class="space-y-2">
						<p class="text-xs font-medium uppercase tracking-wider text-stone-400">Genres</p>
						<div class="flex flex-wrap gap-1.5">
							{#each plexMeta.genres as genre}
								<button
									type="button"
									class="rounded-full border px-2.5 py-1 text-xs font-medium transition"
									class:border-warm-400={watchGenres.includes(genre)}
									class:text-warm-300={watchGenres.includes(genre)}
									class:bg-warm-500={watchGenres.includes(genre)}
									class:bg-opacity-10={watchGenres.includes(genre)}
									class:border-stone-700={!watchGenres.includes(genre)}
									class:text-stone-400={!watchGenres.includes(genre)}
									on:click={() => toggleGenre(genre)}
								>
									{genre}
								</button>
							{/each}
						</div>
					</div>
				{/if}

				<!-- Max duration -->
				<div class="space-y-2">
					<p class="text-xs font-medium uppercase tracking-wider text-stone-400">Max Duration (minutes)</p>
					<input
						class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-warm-400 focus:outline-none"
						type="number"
						min="1"
						placeholder="e.g. 120"
						bind:value={watchMaxDuration}
					/>
				</div>
			</div>
		{/if}
	{/if}

	{#if errorMessage}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
			{errorMessage}
		</div>
	{/if}

	<button
		class="btn-primary w-full py-3"
		type="button"
		disabled={isStarting || (selectedMode === 'watch' && !!plexMetaError)}
		on:click={startSession}
	>
		{isStarting ? 'Starting…' : 'Start session'}
	</button>
</section>
