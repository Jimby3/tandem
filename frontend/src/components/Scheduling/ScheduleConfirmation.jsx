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
      <div className="rounded-lg bg-gray-800 p-4 space-y-3">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Activity</p>
          <p className="mt-0.5 text-base font-semibold text-gray-100">
            {schedule?.activity_title || schedule?.title || 'Activity'}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Proposed Time</p>
          <p className="mt-0.5 text-sm text-gray-200">{formattedDate}</p>
        </div>
        {schedule?.proposed_by && (
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Proposed By</p>
            <p className="mt-0.5 text-sm text-gray-200">{schedule.proposed_by}</p>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          onClick={onDecline}
          className="flex-1 rounded-lg border border-red-800 py-3 text-sm font-medium text-red-400 hover:bg-red-950/40"
        >
          Decline
        </button>
        <button
          onClick={onAccept}
          className="flex-1 rounded-lg bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
