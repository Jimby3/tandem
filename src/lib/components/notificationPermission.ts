export type PermissionState = 'default' | 'denied' | 'granted';

type InstallPromptStateInput = {
	needsInstall: boolean;
	dismissed: boolean;
};

type PermissionAvailabilityInput = {
	browser: boolean;
	hasNotificationApi: boolean;
	hasServiceWorkerApi: boolean;
	hasPushManagerApi: boolean;
	needsInstall: boolean;
};

type PermissionPromptStateInput = {
	canRequestPermission: boolean;
	permissionState: PermissionState;
};

export function isIOSUserAgent(userAgent: string) {
	return /iphone|ipad|ipod/i.test(userAgent);
}

export function shouldShowInstallPrompt({ needsInstall, dismissed }: InstallPromptStateInput) {
	return needsInstall && !dismissed;
}

export function canRequestNotificationPermission({
	browser,
	hasNotificationApi,
	hasServiceWorkerApi,
	hasPushManagerApi,
	needsInstall
}: PermissionAvailabilityInput) {
	return browser && hasNotificationApi && hasServiceWorkerApi && hasPushManagerApi && !needsInstall;
}

export function shouldShowPermissionPrompt({
	canRequestPermission,
	permissionState
}: PermissionPromptStateInput) {
	return canRequestPermission && permissionState === 'default';
}

export function urlBase64ToUint8Array(base64String: string) {
	const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
	const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
	const rawData = atob(base64);
	return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}
