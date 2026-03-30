import Modal from '../Common/Modal';

const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function ActivityDetail({ activity, open, onClose, onEdit }) {
  if (!activity) return null;

  return (
    <Modal open={open} onClose={onClose} title={activity.title}>
      <div className="space-y-4">
        {/* Badges row */}
        <div className="flex flex-wrap gap-2">
          {activity.effort && (
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${effortColors[activity.effort]}`}>
              {activity.effort} effort
            </span>
          )}
          {activity.location && (
            <span className="rounded-full bg-gray-800 px-3 py-1 text-xs font-medium text-gray-300">
              {activity.location}
            </span>
          )}
          {activity.repeatable && (
            <span className="rounded-full bg-indigo-900 px-3 py-1 text-xs font-medium text-indigo-300">
              Repeatable
            </span>
          )}
          {activity.privacy === 'private' && (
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
        {activity.distance && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-gray-400">Distance</h4>
            <p className="text-sm text-gray-200">{activity.distance}</p>
          </div>
        )}

        {/* Duration */}
        {activity.duration && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-gray-400">Duration</h4>
            <p className="text-sm text-gray-200">{activity.duration}</p>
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

        {/* Edit button */}
        <button
          onClick={() => onEdit(activity)}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500"
        >
          Edit Activity
        </button>
      </div>
    </Modal>
  );
}
