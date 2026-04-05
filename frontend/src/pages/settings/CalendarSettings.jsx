// frontend/src/pages/settings/CalendarSettings.jsx
import { useState, useEffect } from 'react';
import CalendarConnectButton from '../../components/Calendar/CalendarConnectButton';
import CalendarStatus from '../../components/Calendar/CalendarStatus';
import { disconnectCalendar, getCalendarStatus, updateTimezone } from '../../api/calendar';

// Common timezones
const COMMON_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (US & Canada)' },
  { value: 'America/Chicago', label: 'Central Time (US & Canada)' },
  { value: 'America/Denver', label: 'Mountain Time (US & Canada)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (US & Canada)' },
  { value: 'America/Phoenix', label: 'Arizona' },
  { value: 'America/Anchorage', label: 'Alaska' },
  { value: 'Pacific/Honolulu', label: 'Hawaii' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Paris', label: 'Paris' },
  { value: 'Europe/Berlin', label: 'Berlin' },
  { value: 'Asia/Tokyo', label: 'Tokyo' },
  { value: 'Asia/Shanghai', label: 'Shanghai' },
  { value: 'Asia/Dubai', label: 'Dubai' },
  { value: 'Australia/Sydney', label: 'Sydney' },
  { value: 'UTC', label: 'UTC' },
];

export default function CalendarSettings() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [currentTimezone, setCurrentTimezone] = useState(null);
  const [selectedTimezone, setSelectedTimezone] = useState('');
  const [updatingTimezone, setUpdatingTimezone] = useState(false);

  useEffect(() => {
    loadTimezone();
  }, [refreshTrigger]);

  const loadTimezone = async () => {
    try {
      const status = await getCalendarStatus();
      if (status.timezone) {
        setCurrentTimezone(status.timezone);
        setSelectedTimezone(status.timezone);
      } else {
        // Auto-detect if not set
        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
        setSelectedTimezone(detected);
      }
    } catch (err) {
      console.error('Failed to load timezone:', err);
    }
  };

  const handleUpdateTimezone = async () => {
    if (!selectedTimezone) return;

    try {
      setUpdatingTimezone(true);
      setError(null);
      setSuccess(null);

      await updateTimezone(selectedTimezone);

      setSuccess('Timezone updated successfully');
      setCurrentTimezone(selectedTimezone);
      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      console.error('Update timezone error:', err);
      setError(err.response?.data?.message || 'Failed to update timezone');
    } finally {
      setUpdatingTimezone(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Are you sure you want to disconnect your Google Calendar?')) {
      return;
    }

    try {
      setDisconnecting(true);
      setError(null);
      setSuccess(null);
      
      await disconnectCalendar();
      
      setSuccess('Calendar disconnected successfully');
      setRefreshTrigger(prev => prev + 1); // Trigger status refresh
    } catch (err) {
      console.error('Disconnect error:', err);
      setError(err.response?.data?.message || 'Failed to disconnect calendar');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleConnect = () => {
    // Triggered when connect button is clicked, before redirect
    setError(null);
    setSuccess(null);
  };

  return (
    <div className="page-shell max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Calendar Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Connect your Google Calendar to sync Tandem activities
        </p>
      </div>

      {/* Status Messages */}
      {success && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/45 p-4">
          <p className="text-sm text-green-300">{success}</p>
        </div>
      )}
      
      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-950/45 p-4">
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* Calendar Status */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Connection Status</h2>
        <CalendarStatus refreshTrigger={refreshTrigger} />
      </div>

      {/* Timezone Settings */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Timezone Settings</h2>
        
        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-4">
          <div>
            <label htmlFor="timezone" className="mb-2 block text-sm font-medium text-slate-300">
              Calendar Timezone
            </label>
            <select
              id="timezone"
              value={selectedTimezone}
              onChange={(e) => setSelectedTimezone(e.target.value)}
              className="field-select"
            >
              <option value="">Select timezone...</option>
              {COMMON_TIMEZONES.map(tz => (
                <option key={tz.value} value={tz.value}>
                  {tz.label} ({tz.value})
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-400">
              Calendar events will be created in this timezone
              {currentTimezone && currentTimezone !== selectedTimezone && (
                <span className="ml-1 text-yellow-400">(unsaved changes)</span>
              )}
            </p>
          </div>

          <button
            onClick={handleUpdateTimezone}
            disabled={updatingTimezone || !selectedTimezone || selectedTimezone === currentTimezone}
            className="btn-primary w-full"
          >
            {updatingTimezone ? 'Updating...' : 'Update Timezone'}
          </button>
        </div>
      </div>

      {/* Connect/Disconnect Actions */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Manage Connection</h2>
        
        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-4">
          <div>
            <h3 className="mb-2 text-sm font-medium text-slate-300">Connect Calendar</h3>
            <CalendarConnectButton onConnect={handleConnect} />
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="mb-2 text-sm font-medium text-slate-300">Disconnect Calendar</h3>
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="btn-danger w-full"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect Google Calendar'}
            </button>
            <p className="mt-2 text-xs text-slate-500">
              This will remove Tandem's access to your Google Calendar
            </p>
          </div>
        </div>
      </div>

      {/* Information */}
      <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/35 p-4">
        <h3 className="mb-2 text-sm font-semibold text-cyan-200">What happens when you connect?</h3>
        <ul className="space-y-1 text-xs text-cyan-100/90">
          <li>• Tandem can create calendar events for scheduled activities</li>
          <li>• Events are synced to your Google Calendar automatically</li>
          <li>• You can view and manage events in Google Calendar</li>
          <li>• Your calendar data is stored securely and never shared</li>
        </ul>
      </div>
    </div>
  );
}
