// frontend/src/components/Calendar/CalendarStatus.jsx
import { useState, useEffect } from 'react';
import { getCalendarStatus } from '../../api/calendar';
import { formatRelativeTime, formatLocalTime } from '../../utils/timezone';

export default function CalendarStatus({ refreshTrigger = 0 }) {
  const [status, setStatus] = useState({ connected: false, loading: true });
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStatus();
  }, [refreshTrigger]);

  const fetchStatus = async () => {
    try {
      setError(null);
      const data = await getCalendarStatus();
      setStatus({ ...data, loading: false });
    } catch (err) {
      console.error('Failed to fetch calendar status:', err);
      setError('Unable to fetch calendar status');
      setStatus({ connected: false, loading: false });
    }
  };

  if (status.loading) {
    return (
      <div className="rounded-xl border border-white/10 bg-slate-950/55 p-4">
        <p className="text-sm text-slate-400">Loading calendar status...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-400/30 bg-red-950/45 p-4">
        <p className="text-sm text-red-300">{error}</p>
      </div>
    );
  }

  if (!status.connected) {
    return (
      <div className="rounded-xl border border-white/10 bg-slate-950/55 p-4">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-slate-500"></div>
          <span className="text-sm font-medium text-slate-300">Not Connected</span>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Connect your Google Calendar to sync activities
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/45 p-4">
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 rounded-full bg-emerald-400"></div>
        <span className="text-sm font-medium text-emerald-200">Connected</span>
      </div>
      
      {status.connectedAt && (
        <p className="mt-2 text-xs text-slate-300/80">
          Connected {formatRelativeTime(status.connectedAt)}
          <span className="ml-1 text-slate-500">
            ({formatLocalTime(status.connectedAt)})
          </span>
        </p>
      )}
      
      {status.timezone && (
        <p className="mt-1 text-xs text-slate-300/80">
          Timezone: <span className="font-mono text-emerald-200">{status.timezone}</span>
        </p>
      )}
      
      {status.lastSyncAt && (
        <p className="mt-1 text-xs text-slate-300/80">
          Last synced {formatRelativeTime(status.lastSyncAt)}
        </p>
      )}
    </div>
  );
}
