import api from './api';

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

export async function requestPushPermission() {
  if (typeof Notification === 'undefined') {
    return { granted: false, reason: 'unsupported' };
  }

  const permission = await Notification.requestPermission();
  return { granted: permission === 'granted', permission };
}

export async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || typeof Notification === 'undefined') {
    return { subscribed: false, reason: 'unsupported' };
  }

  const key = getVapidPublicKey();
  if (!key) {
    return { subscribed: false, reason: 'missing-vapid-key' };
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(key),
  });

  await api.post('/notifications/subscriptions', subscription.toJSON());
  return { subscribed: true, subscription };
}

export async function enablePushNotifications() {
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
