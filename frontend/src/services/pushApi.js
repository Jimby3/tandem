import api from './api';

function isIosDevice() {
  const ua = window.navigator?.userAgent || '';
  const platform = window.navigator?.platform || '';
  const touchPoints = window.navigator?.maxTouchPoints || 0;

  return /iPad|iPhone|iPod/.test(ua) || (/Mac/.test(platform) && touchPoints > 1);
}

function isStandaloneMode() {
  const media = window.matchMedia?.('(display-mode: standalone)');
  const legacyStandalone = window.navigator?.standalone === true;
  return Boolean(media?.matches || legacyStandalone);
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

function getVapidPublicKey() {
  return (import.meta.env.VITE_PUSH_VAPID_PUBLIC_KEY || '').trim();
}

function getPushPreflightIssue() {
  if (!window.isSecureContext) {
    return 'insecure-context';
  }
  if (!('serviceWorker' in navigator) || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (isIosDevice() && !isStandaloneMode()) {
    return 'pwa-required';
  }
  if (!getVapidPublicKey()) {
    return 'missing-vapid-key';
  }
  return null;
}

function classifySubscribeError(error) {
  const name = error?.name || '';
  const message = (error?.message || '').toLowerCase();

  if (name === 'NotAllowedError' || message.includes('denied') || message.includes('permission')) {
    return 'permission-denied';
  }
  if (
    name === 'InvalidStateError' ||
    message.includes('standalone') ||
    message.includes('home screen') ||
    message.includes('service worker')
  ) {
    return 'pwa-required';
  }
  if (
    name === 'InvalidCharacterError' ||
    message.includes('applicationserverkey') ||
    message.includes('base64') ||
    message.includes('vapid')
  ) {
    return 'invalid-vapid-key';
  }

  return 'subscription-failed';
}

export async function requestPushPermission() {
  if (typeof Notification === 'undefined') {
    return { granted: false, reason: 'unsupported' };
  }
  if (isIosDevice() && !isStandaloneMode()) {
    return { granted: false, reason: 'pwa-required' };
  }

  const permission = await Notification.requestPermission();
  return { granted: permission === 'granted', permission };
}

export async function subscribeToPush() {
  const preflightIssue = getPushPreflightIssue();
  if (preflightIssue) {
    return { subscribed: false, reason: preflightIssue };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey()),
    });

    await api.post('/notifications/subscriptions', subscription.toJSON());
    return { subscribed: true, subscription };
  } catch (error) {
    const status = error?.response?.status;
    if (status) {
      return { subscribed: false, reason: 'backend-subscription-failed', status };
    }
    return { subscribed: false, reason: classifySubscribeError(error) };
  }
}

export async function enablePushNotifications() {
  const preflightIssue = getPushPreflightIssue();
  if (preflightIssue) {
    return { enabled: false, reason: preflightIssue };
  }

  const permissionResult = await requestPushPermission();
  if (!permissionResult.granted) {
    return { enabled: false, reason: permissionResult.reason || permissionResult.permission || 'denied' };
  }

  return subscribeToPush();
}

export async function disablePushNotifications(endpoint) {
  if (!endpoint) return { unsubscribed: false, reason: 'missing-endpoint' };
  await api.delete('/notifications/subscriptions', { data: { endpoint } });
  return { unsubscribed: true };
}
