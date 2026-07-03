import { browser } from '$app/environment';
import { writable } from 'svelte/store';

function createAuthStore() {
	const { subscribe, set } = writable(false);

	return {
		subscribe,
		login() {
			set(true);
		},
		async refresh() {
			if (!browser) {
				set(false);
				return false;
			}

			try {
				const response = await fetch('/api/auth/session');
				set(response.ok);
				return response.ok;
			} catch {
				set(false);
				return false;
			}
		},
		async logout() {
			if (browser) {
				const response = await fetch('/api/auth/logout', {
					method: 'POST',
					credentials: 'same-origin'
				});

				if (!response.ok) {
					throw new Error(`Logout failed with status ${response.status}`);
				}
			}

			set(false);
		}
	};
}

export const authStore = createAuthStore();
