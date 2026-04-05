// frontend/src/components/Settings/NotificationSettings.jsx
import { useState, useEffect } from 'react';
import { enablePushNotifications } from '../../services/pushApi';

const PREFS_KEY = 'tandem_notification_prefs';

const defaultPrefs = {
  scoring: true,
  scheduling: true,
  reminders: true,
};

function getPushErrorMessage(reason) {
  if (reason === 'missing-vapid-key') {
    return 'Push setup missing: set VITE_PUSH_VAPID_PUBLIC_KEY and matching backend PUSH_VAPID_PUBLIC_KEY/PUSH_VAPID_PRIVATE_KEY values, then retry.';
  }
  if (reason === 'invalid-vapid-key') {
    return 'Push setup invalid: VAPID public key format is invalid. Regenerate keys and restart frontend/backend.';
  }
  if (reason === 'permission-denied' || reason === 'denied') {
    return 'Push permission is blocked. If Tandem is not listed in iPhone Settings > Notifications yet, open the installed Home Screen app and tap Enable Push Notifications there first.';
  }
  if (reason === 'default') {
    return 'Push permission was not granted. Tap Enable Push Notifications again and allow notifications when prompted.';
  }
  if (reason === 'pwa-required') {
    return 'On iPhone, push works only from the installed Home Screen app. Add Tandem to Home Screen and retry there.';
  }
  if (reason === 'backend-subscription-failed') {
    return 'Push subscription could not be saved on the server. Confirm backend PUSH_VAPID keys are set and restart the backend.';
  }
  if (reason === 'insecure-context') {
    return 'Push requires HTTPS (or localhost). Open Tandem from an HTTPS URL, reinstall to Home Screen, then retry.';
  }
  if (reason === 'unsupported') {
    return 'This device/browser does not support web push for this app context.';
  }
  return 'Push delivery failed. Open Requests to respond in-app and continue.';
}

function getDiagnosticReason(result) {
  if (result?.reason) return result.reason;
  if (result?.status) return `http-${result.status}`;
  return 'unknown';
}

export default function NotificationSettings() {
  const [pushStatus, setPushStatus] = useState({ type: 'idle', message: '' });
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved ? JSON.parse(saved) : defaultPrefs;
    } catch {
      return defaultPrefs;
    }
  });

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  const toggle = (key) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleEnablePush = async () => {
    setPushStatus({ type: 'pending', message: 'Requesting permission…' });
    try {
      const result = await enablePushNotifications();
      if (result.enabled === false || result.subscribed === false) {
        const reason = getDiagnosticReason(result);
        setPushStatus({
          type: 'error',
          message: `${getPushErrorMessage(reason)} (reason: ${reason})`,
        });
        return;
      }
      setPushStatus({ type: 'success', message: 'Push notifications enabled for this device.' });
    } catch (error) {
      setPushStatus({
        type: 'error',
        message: `Push delivery failed. Open Requests to respond in-app and continue. (reason: ${error?.name || 'exception'})`,
      });
    }
  };

  const items = [
    { key: 'scoring', label: 'Scoring Updates', desc: 'When activities are ready to score or scored' },
    { key: 'scheduling', label: 'Scheduling', desc: 'Proposals, confirmations, and cancellations' },
    { key: 'reminders', label: 'Reminders', desc: 'Before scheduled activities start' },
  ];

  return (
    <div className="panel space-y-3">
      <h3 className="text-sm font-semibold text-white">Notifications</h3>
      <button
        type="button"
        onClick={handleEnablePush}
        className="btn-primary w-full"
      >
        Enable Push Notifications
      </button>
      {pushStatus.type !== 'idle' && (
        <p className={`text-xs ${pushStatus.type === 'error' ? 'text-red-300' : 'text-slate-300'}`}>
          {pushStatus.message}
        </p>
      )}
      <div className="space-y-3">
        {items.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-200">{label}</p>
              <p className="text-xs text-slate-500">{desc}</p>
            </div>
            <button
              type="button"
              onClick={() => toggle(key)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                prefs[key] ? 'bg-sky-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  prefs[key] ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
