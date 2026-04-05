import { useSelector } from 'react-redux';
import LoadingSpinner from '../Common/LoadingSpinner';
import { filterActivitiesForWeView } from '../../utils/activityFilters';

const effortColors = {
  Low: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border-red-400/40 bg-red-500/15 text-red-200',
};

export default function ActivityList({ onSelect }) {
  const { items, loading, filters } = useSelector((state) => state.activities);
  const filtered = filterActivitiesForWeView(items, filters);

  if (loading) return <LoadingSpinner />;

  if (filtered.length === 0) {
    return (
      <div className="panel-soft py-12 text-center text-slate-400">
        <p>No activities found</p>
        <p className="mt-1 text-sm">Tap + to add one</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {filtered.map((activity) => (
        <button
          key={activity.id}
          onClick={() => onSelect(activity)}
          className="w-full rounded-2xl border border-white/10 bg-slate-900/45 p-4 text-left shadow-[0_12px_26px_-24px_rgba(15,23,42,0.9)] transition hover:-translate-y-[1px] hover:bg-slate-900/60"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="truncate font-semibold text-white">{activity.title}</h3>
              {activity.description && (
                <p className="mt-1 line-clamp-2 text-sm text-slate-300/80">{activity.description}</p>
              )}
              {activity.tags && activity.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {activity.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="chip px-2 py-0.5 text-[11px]"
                    >
                      {tag}
                    </span>
                  ))}
                  {activity.tags.length > 3 && (
                    <span className="text-xs text-slate-500">+{activity.tags.length - 3}</span>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              {activity.avg_score != null && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  ★ {Number(activity.avg_score).toFixed(0)}
                </span>
              )}
              {activity.effort_level && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${effortColors[activity.effort_level] || 'border-white/10 bg-slate-800 text-slate-400'}`}
                >
                  {activity.effort_level}
                </span>
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
