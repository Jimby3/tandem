// frontend/src/components/Calendar/CalendarConnectButton.jsx
import { useState } from 'react';
import { connectCalendar } from '../../api/calendar';

export default function CalendarConnectButton({ onConnect, disabled = false }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleConnect = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const { authUrl } = await connectCalendar();
      
      // Auto-detect user's timezone and append to callback URL
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const authUrlWithTimezone = `${authUrl}&timezone=${encodeURIComponent(userTimezone)}`;
      
      // Redirect user to Google OAuth consent screen
      window.location.href = authUrlWithTimezone;
      
      // Optionally call onConnect callback before redirect
      if (onConnect) {
        onConnect();
      }
    } catch (err) {
      console.error('Calendar connect error:', err);
      setError(err.response?.data?.message || 'Failed to connect calendar');
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleConnect}
        disabled={disabled || loading}
        className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? 'Connecting...' : 'Connect Google Calendar'}
      </button>
      
      {error && (
        <p className="text-sm text-red-400">{error}</p>
      )}
      
      <p className="text-xs text-gray-400">
        You'll be redirected to Google to authorize calendar access
      </p>
    </div>
  );
}
