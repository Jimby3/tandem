<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { authStore } from '$lib/stores/auth.js';

	type UserProfile = {
		id: number;
		username: string;
		notifications_enabled: boolean;
		has_calendar: boolean;
		partner_username: string | null;
	} | null;

	type TagSummary = {
		id: number;
		name: string;
		usage_count: number;
	};

	type PageData = {
		user: UserProfile;
		calendarConnected: boolean;
		calendarError: string | null;
		calendarSuccess: boolean;
	};

	export let data: PageData;

	let notificationsEnabled = false;
	let saving = false;
	let preferenceError = '';
	let calendarActionError = '';
	let importError = '';
	let importSuccess = '';
	let logoutError = '';
	let calendarSuccessBanner = data.calendarSuccess;
	let calendarErrorBanner = data.calendarError;
	let tags: TagSummary[] = [];
	let tagDrafts: Record<number, string> = {};
	let tagsLoading = false;
	let tagsError = '';
	let tagsSuccess = '';
	let renamingTagId: number | null = null;
	let deletingTagId: number | null = null;
	$: notificationsEnabled = data.user?.notifications_enabled ?? false;
	$: hasLoadedUser = Boolean(data.user);
	$: hasCalendar = data.user?.has_calendar ?? data.calendarConnected;

	onMount(() => {
		void loadTags();

		const currentUrl = new URL(window.location.href);
		const hadCalendarFlags =
			currentUrl.searchParams.has('calendar') || currentUrl.searchParams.has('error');
		if (!hadCalendarFlags) {
			return;
		}

		currentUrl.searchParams.delete('calendar');
		currentUrl.searchParams.delete('error');
		const nextUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
		window.history.replaceState(window.history.state, '', nextUrl);
	});

	function setTagDraft(tagId: number, nextName: string) {
		tagDrafts = { ...tagDrafts, [tagId]: nextName };
	}

	function hydrateTagDrafts(nextTags: TagSummary[]) {
		const drafts: Record<number, string> = {};
		for (const tag of nextTags) {
			drafts[tag.id] = tag.name;
		}
		tagDrafts = drafts;
	}

	function canSaveTag(tag: TagSummary) {
		const draft = tagDrafts[tag.id];
		if (!draft || draft.trim().length === 0) {
			return false;
		}

		return draft.trim().toLowerCase() !== tag.name;
	}

	function isTagBusy(tagId: number) {
		return renamingTagId === tagId || deletingTagId === tagId;
	}

	function formatUsageCount(count: number) {
		return count === 1 ? '1 activity' : `${count} activities`;
	}

	async function loadTags() {
		tagsLoading = true;
		tagsError = '';

		try {
			const response = await fetch('/api/tags', {
				credentials: 'same-origin'
			});
			if (!response.ok) {
				tagsError = 'Unable to load tags.';
				return;
			}

			const payload = (await response.json()) as { tags?: TagSummary[] };
			tags = payload.tags ?? [];
			hydrateTagDrafts(tags);
		} catch (error) {
			tagsError = 'Unable to load tags.';
			console.error('Failed to load tags for settings:', error);
		} finally {
			tagsLoading = false;
		}
	}

	async function saveTagRename(tagId: number) {
		const draft = tagDrafts[tagId]?.trim();
		if (!draft) {
			tagsError = 'Tag name cannot be empty.';
			return;
		}

		renamingTagId = tagId;
		tagsError = '';
		tagsSuccess = '';

		try {
			const response = await fetch(`/api/tags/${tagId}`, {
				method: 'PATCH',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: draft })
			});
			if (!response.ok) {
				tagsError = 'Unable to rename tag.';
				return;
			}

			tagsSuccess = 'Tag updated.';
			await loadTags();
		} catch (error) {
			tagsError = 'Unable to rename tag.';
			console.error('Failed to rename tag:', error);
		} finally {
			renamingTagId = null;
		}
	}

	async function removeTag(tag: TagSummary) {
		if (!window.confirm(`Delete "${tag.name}"? This removes it from all activities.`)) {
			return;
		}

		deletingTagId = tag.id;
		tagsError = '';
		tagsSuccess = '';

		try {
			const response = await fetch(`/api/tags/${tag.id}`, {
				method: 'DELETE',
				credentials: 'same-origin'
			});
			if (!response.ok) {
				tagsError = 'Unable to delete tag.';
				return;
			}

			tagsSuccess = 'Tag deleted.';
			await loadTags();
		} catch (error) {
			tagsError = 'Unable to delete tag.';
			console.error('Failed to delete tag:', error);
		} finally {
			deletingTagId = null;
		}
	}

	async function toggleNotifications(event: Event) {
		if (!hasLoadedUser) {
			preferenceError = 'Reload this page after signing in again to update notification settings.';
			return;
		}

		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement)) {
			return;
		}

		const previousValue = notificationsEnabled;
		notificationsEnabled = input.checked;
		saving = true;
		preferenceError = '';

		try {
			const response = await fetch('/api/settings/notifications', {
				method: 'PUT',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ enabled: notificationsEnabled })
			});
			if (!response.ok) {
				notificationsEnabled = previousValue;
				input.checked = previousValue;
				preferenceError = 'Unable to update notification settings.';
			}
		} catch (error) {
			notificationsEnabled = previousValue;
			input.checked = previousValue;
			preferenceError = 'Unable to update notification settings.';
			console.error('Failed to update notification settings:', error);
		} finally {
			saving = false;
		}
	}

	async function disconnectCalendar() {
		if (!hasLoadedUser) {
			calendarActionError = 'Reload this page after signing in again to update calendar settings.';
			return;
		}

		calendarActionError = '';

		try {
			const response = await fetch('/api/settings/calendar/disconnect', {
				method: 'DELETE',
				credentials: 'same-origin'
			});
			if (!response.ok) {
				calendarActionError = 'Unable to disconnect Google Calendar.';
				return;
			}

			await invalidateAll();
		} catch (error) {
			calendarActionError = 'Unable to disconnect Google Calendar.';
			console.error('Failed to disconnect Google Calendar:', error);
		}
	}

	async function handleImport(event: Event) {
		importError = '';
		importSuccess = '';
		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement)) {
			return;
		}

		const file = input.files?.[0];
		if (!file) {
			return;
		}

		try {
			const payload = await file.text();
			const response = await fetch('/api/import', {
				method: 'POST',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json'
				},
				body: payload
			});

			if (!response.ok) {
				importError = 'Import failed. Ensure this file is a valid Tandem export.';
				return;
			}

			importSuccess = 'Import complete.';
			await invalidateAll();
		} catch (error) {
			importError = 'Import failed. Ensure this file is a valid Tandem export.';
			console.error('Failed to import backup file:', error);
		} finally {
			input.value = '';
		}
	}

	let suggestionText = '';
	let suggestionBusy = false;
	let suggestionError = '';
	let suggestionSuccess = '';

	async function submitSuggestion() {
		if (!suggestionText.trim()) return;
		suggestionBusy = true;
		suggestionError = '';
		suggestionSuccess = '';

		try {
			const response = await fetch('/api/suggestions', {
				method: 'POST',
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ body: suggestionText.trim() })
			});
			if (!response.ok) {
				suggestionError = 'Failed to submit. Try again.';
				return;
			}
			suggestionText = '';
			suggestionSuccess = 'Submitted — thanks!';
		} catch {
			suggestionError = 'Failed to submit. Try again.';
		} finally {
			suggestionBusy = false;
		}
	}

	async function logout() {
		logoutError = '';

		try {
			await authStore.logout();
			await goto('/login');
		} catch (error) {
			logoutError = 'Sign out failed. Please try again.';
			console.error('Failed to sign out from settings page:', error);
		}
	}
</script>

<div class="space-y-6 p-4 pb-24">
	<div class="flex items-center gap-3">
		<a href="/" class="text-stone-400 hover:text-stone-200">← Home</a>
		<h1 class="text-xl font-bold text-stone-100">Settings</h1>
	</div>

	{#if calendarSuccessBanner && hasCalendar}
		<div class="card border-emerald-900 p-3 text-center text-sm text-emerald-400">
			✓ Google Calendar connected
		</div>
	{/if}

	{#if calendarErrorBanner}
		<div class="card border-red-900 p-3 text-center text-sm text-red-400">
			Calendar connection failed. Try again.
		</div>
	{/if}

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Account</h2>
		<p class="text-stone-400">
			Signed in as
			<span class="font-medium text-stone-200">{data.user?.username ?? 'Unknown'}</span>
		</p>
		<p class="text-stone-400">
			Partner
			<span class="font-medium text-stone-200">{data.user?.partner_username ?? 'No partner connected yet'}</span>
		</p>
		{#if !hasLoadedUser}
			<p class="text-xs text-red-400">
				Unable to load account settings. Sign out and sign in again to continue.
			</p>
		{/if}
		<a href="/settings/change-pin" class="block text-sm text-warm-400 hover:text-warm-300">Change PIN →</a>
	</section>

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Notifications</h2>
		<label class="flex cursor-pointer items-center justify-between">
			<span class="text-sm text-stone-300">Push notifications</span>
			<input
				type="checkbox"
				checked={notificationsEnabled}
				on:change={toggleNotifications}
				class="h-6 w-10 cursor-pointer accent-warm-500"
				disabled={saving || !hasLoadedUser}
			/>
		</label>
		<p class="text-xs text-stone-500">
			Receive notifications for schedule proposals, acceptances, and cancellations.
		</p>
		{#if preferenceError}
			<p class="text-xs text-red-400">{preferenceError}</p>
		{/if}
	</section>

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Google Calendar</h2>
		{#if hasCalendar}
			<p class="text-sm text-emerald-400">✓ Connected</p>
			<button type="button" class="text-sm text-red-400 hover:text-red-300" on:click={disconnectCalendar}>
				Disconnect
			</button>
		{:else}
			<p class="text-sm text-stone-400">
				Connect to automatically add scheduled activities to your calendar.
			</p>
			<a href="/api/auth/google" class="block text-sm text-warm-400 hover:text-warm-300">
				Connect Google Calendar →
			</a>
		{/if}
		{#if calendarActionError}
			<p class="text-xs text-red-400">{calendarActionError}</p>
		{/if}
	</section>

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Data</h2>
		<a href="/api/export" class="block text-sm text-warm-400 hover:text-warm-300" download
			>Export all data as JSON →</a
		>
		<label class="block cursor-pointer text-sm text-warm-400 hover:text-warm-300">
			Import from backup →
			<input type="file" accept=".json" class="hidden" on:change={handleImport} />
		</label>
		{#if importSuccess}
			<p class="text-xs text-emerald-400">{importSuccess}</p>
		{/if}
		{#if importError}
			<p class="text-xs text-red-400">{importError}</p>
		{/if}
	</section>

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Tag management</h2>
		<p class="text-xs text-stone-500">Rename or delete tags globally across all activities.</p>
		{#if tagsSuccess}
			<p class="text-xs text-emerald-400">{tagsSuccess}</p>
		{/if}
		{#if tagsError}
			<p class="text-xs text-red-400">{tagsError}</p>
		{/if}
		{#if tagsLoading && tags.length === 0}
			<p class="text-sm text-stone-400">Loading tags…</p>
		{:else if tags.length === 0}
			<p class="text-sm text-stone-400">No tags found yet.</p>
		{:else}
			<div class="space-y-2">
				{#each tags as tag (tag.id)}
					<div class="rounded-xl border border-stone-700 bg-stone-900/70 p-3">
						<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
							<div class="flex-1 space-y-1">
								<input
									class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 focus:border-warm-400 focus:outline-none"
									type="text"
									value={tagDrafts[tag.id] ?? tag.name}
									on:input={(event) => {
										const input = event.currentTarget;
										if (input instanceof HTMLInputElement) {
											setTagDraft(tag.id, input.value);
										}
									}}
									disabled={isTagBusy(tag.id)}
								/>
								<p class="text-xs text-stone-500">{formatUsageCount(tag.usage_count)}</p>
							</div>
							<div class="flex gap-2">
								<button
									type="button"
									class="btn-ghost text-sm"
									on:click={() => saveTagRename(tag.id)}
									disabled={!canSaveTag(tag) || isTagBusy(tag.id)}
								>
									{renamingTagId === tag.id ? 'Saving…' : 'Save'}
								</button>
								<button
									type="button"
									class="text-sm text-red-400 transition hover:text-red-300"
									on:click={() => removeTag(tag)}
									disabled={isTagBusy(tag.id)}
								>
									{deletingTagId === tag.id ? 'Deleting…' : 'Delete'}
								</button>
							</div>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<section class="card space-y-4 p-4">
		<h2 class="font-semibold text-stone-200">Report a Bug / Suggestion</h2>
		<textarea
			class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-warm-400 focus:outline-none"
			rows={3}
			placeholder="What's broken or what would you like to see?"
			bind:value={suggestionText}
			maxlength={2000}
		></textarea>
		{#if suggestionSuccess}
			<p class="text-xs text-emerald-400">{suggestionSuccess}</p>
		{/if}
		{#if suggestionError}
			<p class="text-xs text-red-400">{suggestionError}</p>
		{/if}
		<button
			type="button"
			class="btn-primary"
			disabled={suggestionBusy || !suggestionText.trim()}
			on:click={submitSuggestion}
		>
			{suggestionBusy ? 'Submitting…' : 'Submit'}
		</button>
	</section>

	<button
		type="button"
		on:click={logout}
		class="w-full rounded-xl border border-stone-700 py-3 text-stone-400 transition-colors hover:border-red-800 hover:text-red-400"
	>
		Sign out
	</button>

	{#if logoutError}
		<p class="text-xs text-red-400">{logoutError}</p>
	{/if}
</div>
