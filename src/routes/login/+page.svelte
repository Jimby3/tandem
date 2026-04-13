<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore } from '$lib/stores/auth';

	let username = '';
	let pin = '';
	let loading = false;
	let error = '';

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		loading = true;
		error = '';

		try {
			const response = await fetch('/api/auth/login', {
				method: 'POST',
				headers: {
					'content-type': 'application/json'
				},
				body: JSON.stringify({ username, pin })
			});

			if (!response.ok) {
				const data = await response.json().catch(() => null);
				error = data?.error ?? 'Login failed';
				return;
			}

			authStore.login();
			await goto('/');
		} catch {
			error = 'Login failed';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Tandem</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-stone-950 px-4">
	<div class="w-full max-w-sm space-y-8">
		<div class="text-center">
			<h1 class="text-3xl font-bold tracking-tight text-stone-100">Tandem</h1>
			<p class="mt-2 text-sm text-stone-400">Sign in to continue</p>
		</div>

		<form class="card space-y-4" on:submit={handleSubmit}>
			<div class="space-y-1">
				<label class="text-sm text-stone-300" for="username">Username</label>
				<input
					id="username"
					class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-stone-100 placeholder-stone-600 focus:border-warm-400 focus:outline-none"
					bind:value={username}
					name="username"
					autocomplete="username"
					placeholder="your name"
					required
				/>
			</div>

			<div class="space-y-1">
				<label class="text-sm text-stone-300" for="pin">PIN</label>
				<input
					id="pin"
					class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2.5 text-stone-100 placeholder-stone-600 focus:border-warm-400 focus:outline-none"
					bind:value={pin}
					name="pin"
					type="password"
					inputmode="numeric"
					autocomplete="current-password"
					placeholder="••••"
					required
				/>
			</div>

			{#if error}
				<p class="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
					{error}
				</p>
			{/if}

			<button class="btn-primary w-full py-2.5" type="submit" disabled={loading}>
				{loading ? 'Signing in…' : 'Sign in'}
			</button>
		</form>
	</div>
</div>
