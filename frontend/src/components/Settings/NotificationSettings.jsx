// frontend/src/components/Settings/NotificationSettings.jsx
import { useState, useEffect } from 'react';

const PREFS_KEY = 'tandem_notification_prefs';

const defaultPrefs = {
  scoring: true,
  scheduling: true,
  reminders: true,
};

export default function NotificationSettings() {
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

  const items = [
    { key: 'scoring', label: 'Scoring Updates', desc: 'When activities are ready to score or scored' },
    { key: 'scheduling', label: 'Scheduling', desc: 'Proposals, confirmations, and cancellations' },
    { key: 'reminders', label: 'Reminders', desc: 'Before scheduled activities start' },
  ];

  return (
    <div className="rounded-xl bg-gray-900 p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-200">Notifications</h3>
      <div className="space-y-3">
        {items.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-gray-300">{label}</p>
              <p className="text-xs text-gray-500">{desc}</p>
            </div>
            <button
              type="button"
              onClick={() => toggle(key)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                prefs[key] ? 'bg-indigo-600' : 'bg-gray-700'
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
