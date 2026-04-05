import { useState } from 'react';

function formatDuration(durationMinutes) {
  if (!durationMinutes) return null;
  const hours = Number(durationMinutes) / 60;
  if (!Number.isFinite(hours)) return null;
  return `${Number(hours.toFixed(2))}h`;
}

export default function ScoreForm({ activity, onSubmit, onClose, initialScore = 50, submitLabel = 'Submit Score' }) {
  const [score, setScore] = useState(initialScore);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(score);
  };

  const getScoreColor = () => {
    if (score >= 70) return 'text-emerald-300';
    if (score >= 40) return 'text-amber-300';
    return 'text-red-300';
  };

  const effortColors = { Low: 'text-emerald-300', Medium: 'text-amber-300', High: 'text-red-300' };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-white">{activity?.title}</h3>
        {activity?.description && (
          <p className="text-sm text-slate-300/80">{activity.description}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {activity?.effort_level && (
            <span className={`text-xs font-medium ${effortColors[activity.effort_level]}`}>
              {activity.effort_level} effort
            </span>
          )}
          {activity?.location_type && (
            <span className="text-xs text-slate-500">{activity.location_type}</span>
          )}
          {activity?.duration_minutes && (
            <span className="text-xs text-slate-500">{formatDuration(activity.duration_minutes)}</span>
          )}
        </div>
        {activity?.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {activity.tags.map((tag) => (
              <span
                key={tag}
                className="chip px-2 py-0.5 text-[11px]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col items-center py-4">
        <span className={`text-7xl font-bold tabular-nums ${getScoreColor()}`}>{score}</span>
        <span className="mt-1 text-sm text-slate-500">out of 100</span>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-xs text-slate-500">
          <span>1</span>
          <span>50</span>
          <span>100</span>
        </div>
        <input
          type="range"
          min={1}
          max={100}
          value={score}
          onChange={(e) => setScore(Number(e.target.value))}
          className="w-full accent-emerald-500"
        />
        <div className="flex justify-between text-xs text-slate-500">
          <span>Not great</span>
          <span>Amazing</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onClose}
          className="btn-secondary flex-1"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn-primary flex-1"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
