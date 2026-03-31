// frontend/src/components/TinderMode/SwipeCard.jsx
const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function SwipeCard({ activity, onVote, disabled }) {
  return (
    <div className="w-full max-w-sm">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="text-xl font-bold text-gray-100">{activity.title}</h2>
          {activity.effort_level && (
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-gray-800 text-gray-400'}`}>
              {activity.effort_level}
            </span>
          )}
        </div>

        {/* Description */}
        {activity.description && (
          <p className="text-sm text-gray-400 mb-4 line-clamp-3">{activity.description}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap gap-2 mb-4 text-xs text-gray-500">
          {activity.location_type && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.location_type}</span>
          )}
          {activity.duration_minutes && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.duration_minutes} min</span>
          )}
          {activity.distance_miles && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.distance_miles} mi</span>
          )}
        </div>

        {/* Tags */}
        {activity.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            {(Array.isArray(activity.tags) ? activity.tags : []).map((tag) => (
              <span key={tag} className="rounded-full bg-indigo-950 border border-indigo-800/50 px-2.5 py-0.5 text-xs text-indigo-300">
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Vote buttons */}
        <div className="flex justify-center gap-6 pt-2">
          <button
            onClick={() => onVote('no')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-red-900/40 border-2 border-red-800/40 text-red-400 hover:bg-red-900/60 active:scale-95 transition-all disabled:opacity-50"
          >
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            onClick={() => onVote('yes')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-green-900/40 border-2 border-green-800/40 text-green-400 hover:bg-green-900/60 active:scale-95 transition-all disabled:opacity-50"
          >
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
