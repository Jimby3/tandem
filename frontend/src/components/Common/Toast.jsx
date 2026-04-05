import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { removeNotification } from '../../store/slices/notificationsSlice';

const typeStyles = {
  success: 'border-emerald-400/40 bg-emerald-950/80 text-emerald-100',
  error: 'border-red-400/40 bg-red-950/80 text-red-100',
  info: 'border-emerald-400/40 bg-emerald-950/80 text-emerald-100',
  warning: 'border-amber-400/40 bg-amber-950/80 text-amber-100',
};

function ToastItem({ notification, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(notification.id), 4000);
    return () => clearTimeout(timer);
  }, [notification.id, onDismiss]);

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-[0_18px_40px_-24px_rgba(15,23,42,1)] backdrop-blur ${typeStyles[notification.type] || typeStyles.info}`}
    >
      <span className="flex-1 text-sm">{notification.message}</span>
      <button
        onClick={() => onDismiss(notification.id)}
        className="text-current/75 transition hover:text-current"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export default function Toast() {
  const dispatch = useDispatch();
  const notifications = useSelector((state) => state.notifications.items);

  const handleDismiss = (id) => {
    dispatch(removeNotification(id));
  };

  if (notifications.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2">
      {notifications.map((n) => (
        <ToastItem key={n.id} notification={n} onDismiss={handleDismiss} />
      ))}
    </div>
  );
}
