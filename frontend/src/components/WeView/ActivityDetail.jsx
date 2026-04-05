import { useSelector } from 'react-redux';
import Modal from '../Common/Modal';

const effortColors = {
  Low: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border-red-400/40 bg-red-500/15 text-red-200',
};

function formatDuration(durationMinutes) {
  if (!durationMinutes) return null;
  const hours = Number(durationMinutes) / 60;
  if (!Number.isFinite(hours)) return null;
  return `${Number(hours.toFixed(2))} hours`;
}

export default function ActivityDetail({
  activity,
  open,
  onClose,
  onEdit,
  onDelete,
  onRequestDeletion,
  onSchedule,
  canSchedule,
  canEditScore,
  onEditScore,
}) {
  const userId = useSelector((state) => state.auth.userId);
  if (!activity) return null;

  const isOwner = String(activity.created_by_user_id) === String(userId);

  return (
    <Modal open={open} onClose={onClose} title={activity.title}>
      <div className="space-y-5">
        {/* Avg score */}
        {activity.avg_score != null && (
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-200">
              ★ {Number(activity.avg_score).toFixed(0)} avg score
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {activity.effort_level && (
            <span className={`rounded-full border px-3 py-1 text-xs font-medium ${effortColors[activity.effort_level]}`}>
              {activity.effort_level} effort
            </span>
          )}
          {activity.location_type && (
            <span className="chip">
              {activity.location_type}
            </span>
          )}
          {activity.is_repeatable && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
              Repeatable
            </span>
          )}
          {activity.privacy === 'Private' && (
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
              Private
            </span>
          )}
        </div>

        {activity.description && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-slate-400">Description</h4>
            <p className="break-words text-sm leading-relaxed text-slate-200">{activity.description}</p>
          </div>
        )}

        {activity.duration_minutes && (
          <div>
            <h4 className="mb-1 text-sm font-medium text-slate-400">Duration</h4>
            <p className="text-sm text-slate-200">{formatDuration(activity.duration_minutes)}</p>
          </div>
        )}

        {activity.tags && activity.tags.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium text-slate-400">Tags</h4>
            <div className="flex flex-wrap gap-2">
              {activity.tags.map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {activity.links && activity.links.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium text-slate-400">Links</h4>
             <div className="space-y-1">
               {activity.links.map((link, i) => (
                 <a
                   key={i}
                   href={link}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="block break-all text-sm text-emerald-300 transition hover:text-emerald-200"
                 >
                   {link}
                 </a>
               ))}
             </div>
           </div>
         )}

        {(activity.created_by_username || activity.scheduled_by_username) && (
          <div className="space-y-1 border-t border-white/10 pt-3">
            {activity.created_by_username && (
              <p className="text-xs text-slate-500">Created by {activity.created_by_username}</p>
            )}
            {activity.scheduled_by_username && (
              <p className="text-xs text-slate-500">Scheduled by {activity.scheduled_by_username}</p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {onEditScore && canEditScore && (
            <button
              onClick={() => onEditScore(activity)}
              className="btn-secondary w-full sm:flex-1"
            >
              Edit Score
            </button>
          )}
          {onSchedule && canSchedule && (
            <button
              onClick={() => onSchedule(activity)}
              className="btn-primary w-full sm:flex-1"
            >
              Schedule
            </button>
          )}
          <button
            onClick={() => onEdit(activity)}
            className={onSchedule && canSchedule ? 'btn-secondary w-full sm:flex-1' : 'btn-secondary w-full'}
          >
            Edit
          </button>
          {isOwner && onDelete && (
            <button
              onClick={() => onDelete(activity.id)}
              className="btn-danger w-full sm:w-auto"
            >
              Delete
            </button>
          )}
          {!isOwner && onRequestDeletion && (
            <button
              onClick={() => onRequestDeletion(activity)}
              className="w-full rounded-xl border border-amber-500/30 bg-amber-950/40 px-4 py-2.5 text-sm font-medium text-amber-300 transition hover:bg-amber-900/40 sm:w-auto"
            >
              Request Deletion
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
