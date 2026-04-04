import webpush from 'web-push';
import { config } from '../config/env.js';

const vapidPublicKey = config.push?.vapidPublicKey || '';
const vapidPrivateKey = config.push?.vapidPrivateKey || '';
const vapidContact = config.push?.vapidContact || 'mailto:admin@example.com';

let vapidInitialized = false;

function initializeVapid() {
  if (vapidInitialized) return;
  if (!vapidPublicKey || !vapidPrivateKey) return;

  webpush.setVapidDetails(vapidContact, vapidPublicKey, vapidPrivateKey);
  vapidInitialized = true;
}

function classifyPushError(error) {
  const statusCode = error?.statusCode || error?.status || 0;
  if (statusCode === 404 || statusCode === 410) {
    return 'invalid-subscription';
  }
  if (statusCode === 401 || statusCode === 403) {
    return 'auth-failure';
  }
  return 'transport-failure';
}

/**
 * Send a web push notification in a non-blocking way.
 * Never throws to callers; returns a delivery result object.
 * @param {{ endpoint: string, keys: { p256dh: string, auth: string } }} subscription
 * @param {Record<string, unknown>} payload
 * @returns {Promise<{ sent: boolean, classification: string|null, statusCode?: number }>}
 */
export async function sendPushNotification(subscription, payload) {
  try {
    initializeVapid();
    if (!vapidInitialized) {
      return { sent: false, classification: 'push-not-configured' };
    }

    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { sent: true, classification: null };
  } catch (error) {
    const classification = classifyPushError(error);
    console.error('[pushService] push send failed:', {
      classification,
      statusCode: error?.statusCode || error?.status,
      message: error?.message,
    });
    return {
      sent: false,
      classification,
      statusCode: error?.statusCode || error?.status,
    };
  }
}
