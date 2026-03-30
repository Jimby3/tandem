import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { removeNotification } from '../../store/slices/notificationsSlice';

const typeStyles = {
  success: 'bg-green-800 border-green-600',
  error: 'bg-red-900 border-red-700',
  info: 'bg-indigo-900 border-indigo-700',
  warning: 'bg-yellow-900 border-yellow-700',
};

function ToastItem({ notification, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(notification.id), 4000);
    return () => clearTimeout(timer);
  }, [notification.id, onDismiss]);

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border px-4 py-3 shadow-lg ${typeStyles[notification.type] || typeStyles.info}`}
    >
      <span className="flex-1 text-sm text-gray-100">{notification.message}</span>
      <button
        onClick={() => onDismiss(notification.id)}
        className="text-gray-300 hover:text-white"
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
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-80">
      {notifications.map((n) => (
        <ToastItem key={n.id} notification={n} onDismiss={handleDismiss} />
      ))}
    </div>
  );
}
