<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import NavBar from '$lib/components/NavBar.svelte';
	import NotificationPermission from '$lib/components/NotificationPermission.svelte';
	import { connectSocket, disconnectSocket } from '$lib/stores/socket.js';
	import { wireSocketLifecycle } from './layout-socket-lifecycle.js';

	wireSocketLifecycle({ onMount, onDestroy, connectSocket, disconnectSocket });
</script>

<div class="pb-20">
	<slot />
</div>

<NavBar />
<NotificationPermission />
