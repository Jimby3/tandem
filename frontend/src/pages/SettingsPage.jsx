import React from 'react';
import { useDispatch } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import { addNotification } from '../store/slices/notificationsSlice';
import api from '../services/api';
import SuggestionsForm from '../components/Settings/SuggestionsForm';
import NotificationSettings from '../components/Settings/NotificationSettings';
import CalendarStatus from '../components/Calendar/CalendarStatus';
import CalendarConnectButton from '../components/Calendar/CalendarConnectButton';
import { disconnectCalendar } from '../api/calendar';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';

export default function SettingsPage() {
  const dispatch = useDispatch();
  const [calendarRefresh, setCalendarRefresh] = React.useState(0);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [backupFile, setBackupFile] = React.useState(null);
  const [restoringBackup, setRestoringBackup] = React.useState(false);
  const backupFileInputRef = React.useRef(null);

  const handleExport = async () => {
    try {
      const res = await api.get('/backup/export');
      const json = JSON.stringify(res.data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tandem-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      dispatch(addNotification({ type: 'success', message: 'Backup exported successfully.' }));
    } catch {
      dispatch(addNotification({ type: 'error', message: 'Backup export failed.' }));
    }
  };

  const handleRestore = async () => {
    if (!backupFile) {
      dispatch(addNotification({ type: 'error', message: 'Please select a backup JSON file first.' }));
      return;
    }

    try {
      setRestoringBackup(true);
      const fileContents = await backupFile.text();
      const payload = JSON.parse(fileContents);
      await api.post('/backup/restore', payload);
      dispatch(addNotification({ type: 'success', message: 'Backup restored successfully.' }));
      setBackupFile(null);
      if (backupFileInputRef.current) {
        backupFileInputRef.current.value = '';
      }
    } catch (error) {
      const errorMessage = error?.response?.data?.error || 'Backup restore failed.';
      dispatch(addNotification({ type: 'error', message: errorMessage }));
    } finally {
      setRestoringBackup(false);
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
    <div>
      <div className="page-shell space-y-5">
        <SuggestionsForm />

        <NotificationSettings />

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Google Calendar</CardTitle>
            <CardDescription>Sync activities to your calendar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CalendarStatus refreshTrigger={calendarRefresh} />
            <div className="flex gap-2">
              <CalendarConnectButton />
              <Button
                onClick={handleCalendarDisconnect}
                disabled={disconnecting}
                variant="destructive"
                className="min-h-[44px] flex-1"
              >
                {disconnecting ? 'Disconnecting...' : 'Disconnect'}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Backup & Restore</CardTitle>
            <CardDescription>Export your data or restore from a backup JSON file</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              onClick={handleExport}
              variant="secondary"
              className="flex w-full min-h-[44px] items-center gap-3"
            >
              <svg className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download backup JSON
            </Button>

            <div className="space-y-2">
              <label htmlFor="backup-json-file" className="text-sm text-slate-300">
                Backup JSON file
              </label>
              <input
                id="backup-json-file"
                ref={backupFileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  const selectedFile = event.target.files?.[0] || null;
                  setBackupFile(selectedFile);
                }}
                className="block w-full rounded-lg border border-white/15 bg-[#2a1f34] p-2 text-sm text-slate-100 file:mr-3 file:rounded-md file:border-0 file:bg-[#3a2b49] file:px-3 file:py-2 file:text-slate-100"
              />
            </div>

            <Button
              onClick={handleRestore}
              disabled={restoringBackup}
              className="w-full min-h-[44px]"
            >
              {restoringBackup ? 'Restoring...' : 'Restore backup'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Account</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              onClick={handleLogout}
              variant="destructive"
              className="flex w-full min-h-[44px] items-center gap-3"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
