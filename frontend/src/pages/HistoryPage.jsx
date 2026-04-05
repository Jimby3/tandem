import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { addNotification } from '../store/slices/notificationsSlice';
import api from '../services/api';
import LoadingSpinner from '../components/Common/LoadingSpinner';

const effortColors = {
  Low: 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border border-red-400/40 bg-red-500/15 text-red-200',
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
    <div>
      <div className="page-shell space-y-4">
        {loading ? (
          <LoadingSpinner />
        ) : activities.length === 0 ? (
          <div className="panel-soft py-16 text-center text-slate-500">
            <p>No completed activities yet</p>
            <p className="mt-1 text-sm">Activities you mark as done will appear here</p>
          </div>
        ) : (
          <div className="space-y-2">
            {activities.map((activity) => (
              <div key={activity.id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="truncate font-medium text-white">{activity.title}</h3>
                    {activity.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-slate-300/80">{activity.description}</p>
                    )}
                    {activity.tags && activity.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {activity.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="chip px-2 py-0.5 text-[11px]">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      {activity.score != null && (
                        <div className="flex items-center gap-1">
                          <svg className="h-3.5 w-3.5 text-emerald-300" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                          <span className="text-xs font-medium text-emerald-300">{activity.score}</span>
                        </div>
                      )}
                      {activity.completed_at && (
                        <span className="text-xs text-slate-500">
                          {new Date(activity.completed_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {activity.effort_level && (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-slate-800 text-slate-400'}`}>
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
