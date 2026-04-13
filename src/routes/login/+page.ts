import { browser } from '$app/environment';
import { redirect } from '@sveltejs/kit';
import { authStore } from '$lib/stores/auth.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => {
	if (!browser) return;
	const isAuthenticated = await authStore.refresh();
	if (isAuthenticated) throw redirect(303, '/');
};
