<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import InstallPrompt from './InstallPrompt.svelte';
	import {
		canRequestNotificationPermission,
		isIOSUserAgent,
		shouldShowInstallPrompt,
		shouldShowPermissionPrompt,
		urlBase64ToUint8Array,
		type PermissionState
	} from './notificationPermission.js';

	let dismissed = false;
	let isIOS = false;
	let isStandalone = false;
	let permissionState: PermissionState = 'default';

	$: needsInstall = browser && isIOS && !isStandalone;
	$: hasNotificationApi = browser && 'Notification' in window;
	$: hasServiceWorkerApi = browser && 'serviceWorker' in navigator;
	$: hasPushManagerApi = browser && 'PushManager' in window;
	$: canRequestPermission = canRequestNotificationPermission({
		browser,
		hasNotificationApi,
		hasServiceWorkerApi,
		hasPushManagerApi,
		needsInstall
	});
	$: showInstallPrompt = shouldShowInstallPrompt({ needsInstall, dismissed });
	$: showPermissionPrompt = shouldShowPermissionPrompt({
		canRequestPermission,
		permissionState
	});

	onMount(() => {
		isIOS = isIOSUserAgent(navigator.userAgent);
		isStandalone =
			window.matchMedia('(display-mode: standalone)').matches ||
			(navigator as Navigator & { standalone?: boolean }).standalone === true;

		if ('Notification' in window) {
			permissionState = Notification.permission;
		}
	});

	async function requestPermission() {
		if (!canRequestPermission || !('Notification' in window)) return;

		const result = await Notification.requestPermission();
		permissionState = result;

		if (result === 'granted') {
			await subscribe();
		}
	}

	async function subscribe() {
		if (!('serviceWorker' in navigator)) {
			throw new Error('Service worker is unavailable');
		}

		const serviceWorkerRegistration = await navigator.serviceWorker.ready;
		const vapidKeyResponse = await fetch('/api/push/vapid-key', { credentials: 'same-origin' });
		if (!vapidKeyResponse.ok) {
			throw new Error(`Failed to load VAPID key: ${vapidKeyResponse.status}`);
		}

		const vapidPayload = (await vapidKeyResponse.json()) as { publicKey?: string };
		if (!vapidPayload.publicKey) {
			throw new Error('VAPID key response did not include a publicKey');
		}

		const existingSubscription = await serviceWorkerRegistration.pushManager.getSubscription();
		const subscription =
			existingSubscription ??
			(await serviceWorkerRegistration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToUint8Array(vapidPayload.publicKey)
			}));

		const subscribeResponse = await fetch('/api/push/subscribe', {
			method: 'POST',
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(subscription.toJSON())
		});
		if (!subscribeResponse.ok) {
			throw new Error(`Failed to save push subscription: ${subscribeResponse.status}`);
		}
	}

	function dismissInstallPrompt() {
		dismissed = true;
	}
</script>

{#if showInstallPrompt}
	<InstallPrompt on:dismiss={dismissInstallPrompt} />
{/if}

{#if showPermissionPrompt}
	<div class="fixed bottom-24 left-4 right-4 z-50 card border-warm-700 p-4 shadow-warm">
		<div class="flex items-center gap-3">
			<span class="text-2xl" aria-hidden="true">🔔</span>
			<div class="flex-1">
				<p class="text-sm font-semibold text-stone-100">Enable notifications?</p>
				<p class="mt-0.5 text-xs text-stone-400">
					Get notified about schedule proposals and more.
				</p>
			</div>
			<button type="button" on:click={requestPermission} class="btn-primary shrink-0 px-3 py-2 text-sm">
				Enable
			</button>
		</div>
	</div>
{/if}
