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
	<title>Login</title>
</svelte:head>

<form on:submit={handleSubmit}>
	<label>
		Username
		<input bind:value={username} name="username" autocomplete="username" required />
	</label>

	<label>
		PIN
		<input
			bind:value={pin}
			name="pin"
			type="password"
			inputmode="numeric"
			autocomplete="current-password"
			required
		/>
	</label>

	{#if error}
		<p>{error}</p>
	{/if}

	<button type="submit" disabled={loading}>
		{loading ? 'Signing in…' : 'Sign in'}
	</button>
</form>
