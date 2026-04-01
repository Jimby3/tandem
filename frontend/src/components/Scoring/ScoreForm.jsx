import { useState } from 'react';

export default function ScoreForm({ activity, onSubmit, onClose }) {
  const [score, setScore] = useState(50);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(score);
  };

  const getScoreColor = () => {
    if (score >= 70) return 'text-green-400';
    if (score >= 40) return 'text-yellow-400';
    return 'text-red-400';
  };

  const effortColors = { Low: 'text-green-400', Medium: 'text-yellow-400', High: 'text-red-400' };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Activity info */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-gray-100">{activity?.title}</h3>
        {activity?.description && (
          <p className="text-sm text-gray-400">{activity.description}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {activity?.effort_level && (
            <span className={`text-xs font-medium ${effortColors[activity.effort_level]}`}>
              {activity.effort_level} effort
            </span>
          )}
          {activity?.location_type && (
            <span className="text-xs text-gray-500">{activity.location_type}</span>
          )}
          {activity?.duration_minutes && (
            <span className="text-xs text-gray-500">{activity.duration_minutes} min</span>
          )}
        </div>
        {activity?.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {activity.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Score display */}
      <div className="flex flex-col items-center py-4">
        <span className={`text-7xl font-bold tabular-nums ${getScoreColor()}`}>{score}</span>
        <span className="mt-1 text-sm text-gray-500">out of 100</span>
      </div>

      {/* Slider */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs text-gray-500">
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
          className="w-full accent-indigo-500"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>Not great</span>
          <span>Amazing</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg border border-gray-700 py-3 text-sm font-medium text-gray-400 hover:bg-gray-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-1 rounded-lg bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Submit Score
        </button>
      </div>
    </form>
  );
}
