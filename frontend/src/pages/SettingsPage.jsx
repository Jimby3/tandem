import React from 'react';
import { useDispatch } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import api from '../services/api';
import SuggestionsForm from '../components/Settings/SuggestionsForm';
import NotificationSettings from '../components/Settings/NotificationSettings';
import PromoteButton from '../components/PromoteButton';
import CalendarStatus from '../components/Calendar/CalendarStatus';
import CalendarConnectButton from '../components/Calendar/CalendarConnectButton';
import { disconnectCalendar } from '../api/calendar';

export default function SettingsPage() {
  const dispatch = useDispatch();
  const [calendarRefresh, setCalendarRefresh] = React.useState(0);
  const [disconnecting, setDisconnecting] = React.useState(false);

  const handleExport = async () => {
    try {
      const res = await api.get('/activities');
      const json = JSON.stringify(res.data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tandem-activities-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      dispatch(addNotification({ type: 'success', message: 'Data exported!' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Export failed' }));
    }
  };

  const handleLogout = () => {
    dispatch(logout());
  };

  const handleCalendarDisconnect = async () => {
    if (!window.confirm('Are you sure you want to disconnect your Google Calendar?')) {
      return;
    }
    try {
      setDisconnecting(true);
      await disconnectCalendar();
      dispatch(addNotification({ type: 'success', message: 'Calendar disconnected' }));
      setCalendarRefresh(prev => prev + 1);
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Failed to disconnect calendar' }));
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-5">
        <h1 className="text-2xl font-bold text-gray-100">Settings</h1>

        {/* Suggestions */}
        <SuggestionsForm />

        {/* Notifications */}
        <NotificationSettings />

        {/* Calendar */}
        <div className="rounded-xl bg-gray-900 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-200">Google Calendar</h3>
            <p className="mt-0.5 text-xs text-gray-500">Sync activities to your calendar</p>
          </div>
          <CalendarStatus refreshTrigger={calendarRefresh} />
          <div className="flex gap-2">
            <CalendarConnectButton />
            <button
              onClick={handleCalendarDisconnect}
              disabled={disconnecting}
              className="flex-1 rounded-lg border border-red-900/50 px-4 py-2.5 text-sm text-red-400 hover:bg-red-950/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect'}
            </button>
          </div>
        </div>

        {/* Deployment */}
        <div className="rounded-xl bg-gray-900 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-200">Deployment</h3>
            <p className="mt-0.5 text-xs text-gray-500">Promote dev to production</p>
          </div>
          <PromoteButton variant="inline" />
        </div>

        {/* Data export */}
        <div className="rounded-xl bg-gray-900 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-200">Export Data</h3>
            <p className="mt-0.5 text-xs text-gray-500">Download all your activities as JSON</p>
          </div>
          <button
            onClick={handleExport}
            className="flex w-full items-center gap-3 rounded-lg border border-gray-700 px-4 py-3 text-sm text-gray-300 hover:bg-gray-800 transition-colors min-h-[44px]"
          >
            <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download activities.json
          </button>
        </div>

        {/* Account */}
        <div className="rounded-xl bg-gray-900 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-200">Account</h3>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg border border-red-900/50 px-4 py-3 text-sm text-red-400 hover:bg-red-950/30 transition-colors min-h-[44px]"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
