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
      <div className="rounded-lg border border-gray-700 bg-gray-800 p-4">
        <p className="text-sm text-gray-400">Loading calendar status...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-900 bg-red-950 p-4">
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!status.connected) {
    return (
      <div className="rounded-lg border border-gray-700 bg-gray-800 p-4">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-gray-500"></div>
          <span className="text-sm font-medium text-gray-300">Not Connected</span>
        </div>
        <p className="mt-2 text-xs text-gray-400">
          Connect your Google Calendar to sync activities
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-green-900 bg-green-950 p-4">
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 rounded-full bg-green-500"></div>
        <span className="text-sm font-medium text-green-300">Connected</span>
      </div>
      
      {status.connectedAt && (
        <p className="mt-2 text-xs text-gray-400">
          Connected {formatRelativeTime(status.connectedAt)}
          <span className="ml-1 text-gray-500">
            ({formatLocalTime(status.connectedAt)})
          </span>
        </p>
      )}
      
      {status.timezone && (
        <p className="mt-1 text-xs text-gray-400">
          Timezone: <span className="text-green-300 font-mono">{status.timezone}</span>
        </p>
      )}
      
      {status.lastSyncAt && (
        <p className="mt-1 text-xs text-gray-400">
          Last synced {formatRelativeTime(status.lastSyncAt)}
        </p>
      )}
    </div>
  );
}
