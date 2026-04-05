export default function ScheduleConfirmation({ schedule, onAccept, onDecline }) {
  const formattedDate = schedule?.scheduled_at
    ? new Date(schedule.scheduled_at).toLocaleString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Unknown time';

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/55 p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Activity</p>
          <p className="mt-0.5 text-base font-semibold text-white">
            {schedule?.activity_title || schedule?.title || 'Activity'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Proposed Time</p>
          <p className="mt-0.5 text-sm text-slate-200">{formattedDate}</p>
        </div>
        {schedule?.proposed_by && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Proposed By</p>
            <p className="mt-0.5 text-sm text-slate-200">{schedule.proposed_by}</p>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          onClick={onDecline}
          className="btn-danger flex-1"
        >
          Decline
        </button>
        <button
          onClick={onAccept}
          className="btn-primary flex-1"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
