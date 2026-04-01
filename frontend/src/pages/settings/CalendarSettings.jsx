// frontend/src/pages/settings/CalendarSettings.jsx
import { useState } from 'react';
import CalendarConnectButton from '../../components/Calendar/CalendarConnectButton';
import CalendarStatus from '../../components/Calendar/CalendarStatus';
import { disconnectCalendar } from '../../api/calendar';

export default function CalendarSettings() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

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
    <div className="mx-auto max-w-2xl space-y-6 p-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Calendar Settings</h1>
        <p className="mt-1 text-sm text-gray-400">
          Connect your Google Calendar to sync Tandem activities
        </p>
      </div>

      {/* Status Messages */}
      {success && (
        <div className="rounded-lg border border-green-900 bg-green-950 p-4">
          <p className="text-sm text-green-300">{success}</p>
        </div>
      )}
      
      {error && (
        <div className="rounded-lg border border-red-900 bg-red-950 p-4">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Calendar Status */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Connection Status</h2>
        <CalendarStatus refreshTrigger={refreshTrigger} />
      </div>

      {/* Connect/Disconnect Actions */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Manage Connection</h2>
        
        <div className="rounded-lg border border-gray-700 bg-gray-800 p-4 space-y-4">
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-2">Connect Calendar</h3>
            <CalendarConnectButton onConnect={handleConnect} />
          </div>

          <div className="border-t border-gray-700 pt-4">
            <h3 className="text-sm font-medium text-gray-300 mb-2">Disconnect Calendar</h3>
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="w-full rounded-lg border border-red-800 bg-red-950 px-4 py-2 text-red-300 hover:bg-red-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect Google Calendar'}
            </button>
            <p className="mt-2 text-xs text-gray-500">
              This will remove Tandem's access to your Google Calendar
            </p>
          </div>
        </div>
      </div>

      {/* Information */}
      <div className="rounded-lg border border-blue-900 bg-blue-950 p-4">
        <h3 className="text-sm font-semibold text-blue-300 mb-2">What happens when you connect?</h3>
        <ul className="space-y-1 text-xs text-blue-200">
          <li>• Tandem can create calendar events for scheduled activities</li>
          <li>• Events are synced to your Google Calendar automatically</li>
          <li>• You can view and manage events in Google Calendar</li>
          <li>• Your calendar data is stored securely and never shared</li>
        </ul>
      </div>
    </div>
  );
}
