<script lang="ts">
	import { goto } from '$app/navigation';

	let currentPin = '';
	let newPin = '';
	let confirmPin = '';
	let loading = false;
	let success = false;
	let error = '';

	function validateForm() {
		if (currentPin.length < 4 || currentPin.length > 12) {
			error = 'Current PIN must be 4-12 characters.';
			return false;
		}

		if (newPin !== confirmPin) {
			error = 'PINs do not match.';
			return false;
		}

		if (newPin.length < 4 || newPin.length > 12) {
			error = 'New PIN must be 4-12 characters.';
			return false;
		}

		return true;
	}

	async function handleSubmit() {
		if (loading) {
			return;
		}

		error = '';
		if (!validateForm()) {
			return;
		}

		loading = true;
		try {
			const response = await fetch('/api/settings/pin', {
				method: 'PUT',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					current_pin: currentPin,
					new_pin: newPin
				})
			});

			if (!response.ok) {
				const payload = (await response.json().catch(() => ({}))) as { error?: string };
				error = payload.error ?? 'Failed to change PIN.';
				return;
			}

			success = true;
			setTimeout(() => {
				void goto('/settings');
			}, 1500);
		} catch (requestError) {
			error = 'Failed to change PIN.';
			console.error('Failed to change PIN:', requestError);
		} finally {
			loading = false;
		}
	}
</script>

<div class="space-y-6 p-4 pb-24">
	<div class="flex items-center gap-3">
		<a href="/settings" class="text-stone-400 hover:text-stone-200">← Settings</a>
		<h1 class="text-xl font-bold text-stone-100">Change PIN</h1>
	</div>

	{#if success}
		<div class="card p-4 text-center text-emerald-300">
			<p class="text-2xl">✓</p>
			<p class="mt-1">PIN changed successfully.</p>
		</div>
	{:else}
		<form on:submit|preventDefault={handleSubmit} class="card space-y-4 p-4">
			<div class="space-y-2">
				<label for="current-pin" class="text-sm text-stone-400">Current PIN</label>
				<input
					id="current-pin"
					type="password"
					maxlength="12"
					class="w-full rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 tracking-widest text-stone-100 focus:border-warm-500 focus:outline-none"
					placeholder="••••"
					bind:value={currentPin}
					required
				/>
			</div>

			<div class="space-y-2">
				<label for="new-pin" class="text-sm text-stone-400">New PIN</label>
				<input
					id="new-pin"
					type="password"
					maxlength="12"
					class="w-full rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 tracking-widest text-stone-100 focus:border-warm-500 focus:outline-none"
					placeholder="••••"
					bind:value={newPin}
					required
				/>
			</div>

			<div class="space-y-2">
				<label for="confirm-pin" class="text-sm text-stone-400">Confirm New PIN</label>
				<input
					id="confirm-pin"
					type="password"
					maxlength="12"
					class="w-full rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 tracking-widest text-stone-100 focus:border-warm-500 focus:outline-none"
					placeholder="••••"
					bind:value={confirmPin}
					required
				/>
			</div>

			{#if error}
				<p class="text-sm text-red-400">{error}</p>
			{/if}

			<button
				type="submit"
				class="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
				disabled={loading || !currentPin || !newPin || !confirmPin}
			>
				{loading ? 'Saving…' : 'Change PIN'}
			</button>
		</form>
	{/if}
</div>
