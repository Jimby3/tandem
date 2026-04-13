<script lang="ts">
	import { page } from '$app/stores';
	import { getTabAriaCurrent, isTabActive } from './nav-routing.js';

	type Tab = {
		href: string;
		label: string;
	};

	const tabs: Tab[] = [
		{ href: '/', label: 'Home' },
		{ href: '/activities', label: 'Activities' },
		{ href: '/requests', label: 'Requests' },
		{ href: '/right-now', label: 'Right Now' }
	];

	$: pathname = $page.url.pathname;

</script>

<nav class="fixed inset-x-0 bottom-0 border-t border-stone-800/80 bg-stone-950/95 px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2 backdrop-blur">
	<div class="mx-auto grid max-w-3xl grid-cols-4 gap-2">
		{#each tabs as tab}
			<a
				href={tab.href}
				aria-current={getTabAriaCurrent(pathname, tab.href)}
				class:is-active={isTabActive(pathname, tab.href)}
				class="flex flex-col items-center rounded-2xl px-2 py-2 text-xs font-medium transition"
			>
				<span>{tab.label}</span>
			</a>
		{/each}
	</div>
</nav>

<style>
	a {
		color: rgb(168 162 158);
	}

	a:hover {
		color: rgb(245 158 11);
		background: rgb(28 25 23 / 0.8);
	}

	a.is-active {
		color: rgb(245 158 11);
		background: rgb(41 37 36 / 0.95);
	}
</style>
