import { useSelector } from 'react-redux';
import Modal from '../Common/Modal';

const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function ActivityDetail({ activity, open, onClose, onEdit, onDelete, onRequestDeletion, onSchedule }) {
  const userId = useSelector((state) => state.auth.userId);
  if (!activity) return null;

  const isOwner = String(activity.created_by_user_id) === String(userId);

  return (
    <Modal open={open} onClose={onClose} title={activity.title}>
      <div className="space-y-4">
        {/* Avg score */}
        {activity.avg_score != null && (
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-900/60 px-3 py-1 text-sm font-semibold text-indigo-300">
              ★ {Number(activity.avg_score).toFixed(0)} avg score
            </span>
          </div>
        )}

        {/* Badges row */}
        <div className="flex flex-wrap gap-2">
          {activity.effort_level && (
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${effortColors[activity.effort_level]}`}>
              {activity.effort_level} effort
            </span>
          )}
          {activity.location_type && (
            <span className="rounded-full bg-gray-800 px-3 py-1 text-xs font-medium text-gray-300">
              {activity.location_type}
            </span>
          )}
          {activity.is_repeatable && (
            <span className="rounded-full bg-indigo-900 px-3 py-1 text-xs font-medium text-indigo-300">
              Repeatable
            </span>
          )}
          {activity.privacy === 'Private' && (
            <span className="rounded-full bg-violet-900 px-3 py-1 text-xs font-medium text-violet-300">
              Private
            </span>
          )}
        </div>

        {/* Description */}
        {activity.description && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-gray-400">Description</h4>
            <p className="text-sm text-gray-200">{activity.description}</p>
          </div>
        )}

        {/* Distance */}
        {activity.distance_miles && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-gray-400">Distance</h4>
            <p className="text-sm text-gray-200">{activity.distance_miles} miles</p>
          </div>
        )}

        {/* Duration */}
        {activity.duration_minutes && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-gray-400">Duration</h4>
            <p className="text-sm text-gray-200">{activity.duration_minutes} min</p>
          </div>
        )}

        {/* Tags */}
        {activity.tags && activity.tags.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium text-gray-400">Tags</h4>
            <div className="flex flex-wrap gap-2">
              {activity.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-gray-800 px-3 py-1 text-xs text-gray-300">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Links */}
        {activity.links && activity.links.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium text-gray-400">Links</h4>
            <div className="space-y-1">
              {activity.links.map((link, i) => (
                <a
                  key={i}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-sm text-indigo-400 hover:text-indigo-300"
                >
                  {link}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Audit trail */}
        {(activity.created_by_username || activity.scheduled_by_username) && (
          <div className="border-t border-gray-800 pt-3 space-y-1">
            {activity.created_by_username && (
              <p className="text-xs text-gray-500">Created by {activity.created_by_username}</p>
            )}
            {activity.scheduled_by_username && (
              <p className="text-xs text-gray-500">Scheduled by {activity.scheduled_by_username}</p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => onSchedule && onSchedule(activity)}
            className="w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500"
          >
            📅 Schedule This
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => onEdit(activity)}
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500"
            >
              Edit
            </button>
            {isOwner && onDelete && (
              <button
                onClick={() => onDelete(activity.id)}
                className="rounded-lg border border-red-900/50 px-4 py-2.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-950/30"
              >
                Delete
              </button>
            )}
            {!isOwner && onRequestDeletion && (
              <button
                onClick={() => onRequestDeletion(activity)}
                className="rounded-lg border border-orange-900/50 px-4 py-2.5 text-sm font-medium text-orange-400 transition-colors hover:bg-orange-950/30"
              >
                Request Deletion
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
