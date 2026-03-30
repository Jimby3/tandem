import { useSelector } from 'react-redux';
import LoadingSpinner from '../Common/LoadingSpinner';

const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function ActivityList({ onSelect }) {
  const { items, loading, filters } = useSelector((state) => state.activities);

  const filtered = items.filter((activity) => {
    if (filters.search) {
      const q = filters.search.toLowerCase();
      if (
        !activity.title?.toLowerCase().includes(q) &&
        !activity.description?.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (filters.effort && activity.effort !== filters.effort) return false;
    if (filters.location && activity.location !== filters.location) return false;
    if (filters.tags && filters.tags.length > 0) {
      const actTags = activity.tags || [];
      if (!filters.tags.some((t) => actTags.includes(t))) return false;
    }
    return true;
  });

  if (loading) return <LoadingSpinner />;

  if (filtered.length === 0) {
    return (
      <div className="py-12 text-center text-gray-500">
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
          className="w-full rounded-xl bg-gray-900 p-4 text-left transition-colors hover:bg-gray-800"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-gray-100 truncate">{activity.title}</h3>
              {activity.description && (
                <p className="mt-1 text-sm text-gray-400 line-clamp-2">{activity.description}</p>
              )}
              {/* Tags */}
              {activity.tags && activity.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {activity.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-400"
                    >
                      {tag}
                    </span>
                  ))}
                  {activity.tags.length > 3 && (
                    <span className="text-xs text-gray-500">+{activity.tags.length - 3}</span>
                  )}
                </div>
              )}
            </div>
            {/* Effort badge */}
            {activity.effort && (
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort] || 'bg-gray-800 text-gray-400'}`}
              >
                {activity.effort}
              </span>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
