import { describe, expect, it } from 'vitest';
import {
	canRequestNotificationPermission,
	isIOSUserAgent,
	shouldShowInstallPrompt,
	shouldShowPermissionPrompt,
	urlBase64ToUint8Array
} from './notificationPermission.js';

describe('isIOSUserAgent', () => {
	it('returns true for iPhone and iPad user agents', () => {
		expect(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(true);
		expect(isIOSUserAgent('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe(true);
	});

	it('returns false for non-iOS user agents', () => {
		expect(isIOSUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 9)')).toBe(false);
	});
});

describe('shouldShowInstallPrompt', () => {
	it('shows install prompt on iOS Safari before dismissal', () => {
		expect(shouldShowInstallPrompt({ needsInstall: true, dismissed: false })).toBe(true);
	});

	it('hides install prompt when dismissed or already installed', () => {
		expect(shouldShowInstallPrompt({ needsInstall: true, dismissed: true })).toBe(false);
		expect(shouldShowInstallPrompt({ needsInstall: false, dismissed: false })).toBe(false);
	});
});

describe('canRequestNotificationPermission', () => {
	it('requires browser Notification support and no install prerequisite', () => {
		expect(
			canRequestNotificationPermission({
				browser: true,
				hasNotificationApi: true,
				hasServiceWorkerApi: true,
				hasPushManagerApi: true,
				needsInstall: false
			})
		).toBe(true);
	});

	it('returns false when Notification API is unavailable or install is required', () => {
		expect(
			canRequestNotificationPermission({
				browser: true,
				hasNotificationApi: false,
				hasServiceWorkerApi: true,
				hasPushManagerApi: true,
				needsInstall: false
			})
		).toBe(false);
		expect(
			canRequestNotificationPermission({
				browser: true,
				hasNotificationApi: true,
				hasServiceWorkerApi: true,
				hasPushManagerApi: true,
				needsInstall: true
			})
		).toBe(false);
		expect(
			canRequestNotificationPermission({
				browser: true,
				hasNotificationApi: true,
				hasServiceWorkerApi: false,
				hasPushManagerApi: true,
				needsInstall: false
			})
		).toBe(false);
		expect(
			canRequestNotificationPermission({
				browser: true,
				hasNotificationApi: true,
				hasServiceWorkerApi: true,
				hasPushManagerApi: false,
				needsInstall: false
			})
		).toBe(false);
	});
});

describe('shouldShowPermissionPrompt', () => {
	it('shows only when permission is default and requesting is allowed', () => {
		expect(shouldShowPermissionPrompt({ canRequestPermission: true, permissionState: 'default' })).toBe(
			true
		);
	});

	it('hides for denied or granted states', () => {
		expect(shouldShowPermissionPrompt({ canRequestPermission: true, permissionState: 'denied' })).toBe(false);
		expect(shouldShowPermissionPrompt({ canRequestPermission: true, permissionState: 'granted' })).toBe(
			false
		);
	});
});

describe('urlBase64ToUint8Array', () => {
	it('decodes URL-safe base64 with missing padding', () => {
		const decoded = urlBase64ToUint8Array('SGVsbG8');
		expect(Array.from(decoded)).toEqual([72, 101, 108, 108, 111]);
	});
});
