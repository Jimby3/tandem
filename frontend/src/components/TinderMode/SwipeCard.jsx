// frontend/src/components/TinderMode/SwipeCard.jsx
const effortColors = {
  Low: 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border border-red-400/40 bg-red-500/15 text-red-200',
};

function formatDuration(durationMinutes) {
  if (!durationMinutes) return null;
  const hours = Number(durationMinutes) / 60;
  if (!Number.isFinite(hours)) return null;
  return `${Number(hours.toFixed(2))}h`;
}

export default function SwipeCard({ activity, onVote, disabled }) {
  return (
    <div className="w-full max-w-sm">
      <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-[0_30px_80px_-40px_rgba(56,189,248,0.85)]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="text-xl font-bold text-white">{activity.title}</h2>
          {activity.effort_level && (
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-slate-800 text-slate-400'}`}>
              {activity.effort_level}
            </span>
          )}
        </div>

        {activity.description && (
          <p className="mb-4 line-clamp-3 text-sm text-slate-300/85">{activity.description}</p>
        )}

        <div className="mb-4 flex flex-wrap gap-2 text-xs text-slate-400">
          {activity.location_type && (
            <span className="chip">{activity.location_type}</span>
          )}
          {activity.duration_minutes && (
            <span className="chip">{formatDuration(activity.duration_minutes)}</span>
          )}
        </div>

        {activity.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            {(Array.isArray(activity.tags) ? activity.tags : []).map((tag) => (
              <span key={tag} className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-200">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex justify-center gap-6 pt-2">
          <button
            onClick={() => onVote('no')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red-400/35 bg-red-500/15 text-red-300 transition-all hover:bg-red-500/25 active:scale-95 disabled:opacity-50"
          >
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            onClick={() => onVote('yes')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/35 bg-emerald-500/15 text-emerald-300 transition-all hover:bg-emerald-500/25 active:scale-95 disabled:opacity-50"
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
