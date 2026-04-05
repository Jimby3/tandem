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
      
      // Optionally call onConnect callback before redirect
      if (onConnect) {
        onConnect();
      }

      const { authUrl } = await connectCalendar();

      // Redirect user to Google OAuth consent screen
      window.location.href = authUrl;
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
        className="btn-primary w-full"
      >
        {loading ? 'Connecting...' : 'Connect Google Calendar'}
      </button>
      
      {error && (
        <p className="text-sm text-red-300">{error}</p>
      )}
      
      <p className="text-xs text-slate-400">
        You'll be redirected to Google to authorize calendar access
      </p>
    </div>
  );
}
