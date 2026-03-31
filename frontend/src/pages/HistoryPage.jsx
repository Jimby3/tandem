import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { addNotification } from '../store/slices/notificationsSlice';
import api from '../services/api';
import LoadingSpinner from '../components/Common/LoadingSpinner';

const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function HistoryPage() {
  const dispatch = useDispatch();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/activities?status=Done')
      .then((res) => setActivities(res.data))
      .catch(() => dispatch(addNotification({ type: 'error', message: 'Failed to load history' })))
      .finally(() => setLoading(false));
  }, [dispatch]);

  return (
    <div className="min-h-screen bg-gray-950 pb-24">
      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-4">
        <h1 className="text-2xl font-bold text-gray-100">History</h1>

        {loading ? (
          <LoadingSpinner />
        ) : activities.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            <p>No completed activities yet</p>
            <p className="mt-1 text-sm">Activities you mark as done will appear here</p>
          </div>
        ) : (
          <div className="space-y-2">
            {activities.map((activity) => (
              <div key={activity.id} className="rounded-xl bg-gray-900 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-100 truncate">{activity.title}</h3>
                    {activity.description && (
                      <p className="mt-1 text-sm text-gray-400 line-clamp-2">{activity.description}</p>
                    )}
                    {activity.tags && activity.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {activity.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-400">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      {activity.score != null && (
                        <div className="flex items-center gap-1">
                          <svg className="h-3.5 w-3.5 text-violet-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          <span className="text-xs text-violet-300 font-medium">{activity.score}</span>
                        </div>
                      )}
                      {activity.completed_at && (
                        <span className="text-xs text-gray-500">
                          {new Date(activity.completed_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {activity.effort_level && (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-gray-800 text-gray-400'}`}>
                      {activity.effort_level}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
