// frontend/src/components/Settings/NotificationSettings.jsx
import { useState, useEffect } from 'react';
import { enablePushNotifications } from '../../services/pushApi';

const PREFS_KEY = 'tandem_notification_prefs';

const defaultPrefs = {
  scoring: true,
  scheduling: true,
  reminders: true,
};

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
        if (result.reason === 'missing-vapid-key') {
          setPushStatus({
            type: 'error',
            message:
              'Push setup missing: set VITE_PUSH_VAPID_PUBLIC_KEY and matching backend PUSH_VAPID_PUBLIC_KEY/PUSH_VAPID_PRIVATE_KEY values, then retry.',
          });
          return;
        }
        setPushStatus({
          type: 'error',
          message: 'Push delivery failed. Open Requests to respond in-app and continue.',
        });
        return;
      }
      setPushStatus({ type: 'success', message: 'Push notifications enabled for this device.' });
    } catch {
      setPushStatus({
        type: 'error',
        message: 'Push delivery failed. Open Requests to respond in-app and continue.',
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
