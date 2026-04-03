import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchSchedules, markScheduleDone } from '../../store/slices/scheduleSlice';
import { addNotification } from '../../store/slices/notificationsSlice';

function formatScheduleTime(schedule) {
  const value = schedule.scheduled_for || schedule.proposed_time || schedule.scheduled_at;
  if (!value) return 'Time not available';
  const date = new Date(value);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isStarted(schedule) {
  const value = schedule.scheduled_for || schedule.proposed_time || schedule.scheduled_at;
  if (!value) return false;
  return new Date(value).getTime() <= Date.now();
}

export default function ConfirmedSchedulesPanel() {
  const dispatch = useDispatch();
  const schedules = useSelector((state) => state.schedule.items);
  const loading = useSelector((state) => state.schedule.loading);
  const scheduleError = useSelector((state) => state.schedule.error);
  const [activeDoneId, setActiveDoneId] = useState(null);
  const [inlineError, setInlineError] = useState(null);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (!fetchedRef.current && !loading && schedules.length === 0) {
      fetchedRef.current = true;
      dispatch(fetchSchedules());
    }
  }, [dispatch, loading, schedules.length]);

  const confirmed = useMemo(
    () =>
      schedules
        .filter((s) => String(s.status).toLowerCase() === 'confirmed')
        .sort((a, b) => {
          const aTs = new Date(a.scheduled_for || a.proposed_time || a.scheduled_at || 0).getTime();
          const bTs = new Date(b.scheduled_for || b.proposed_time || b.scheduled_at || 0).getTime();
          return aTs - bTs;
        }),
    [schedules]
  );

  const handleMarkDone = async (scheduleId) => {
    try {
      setInlineError(null);
      setActiveDoneId(scheduleId);
      await dispatch(markScheduleDone({ id: scheduleId })).unwrap();
      dispatch(addNotification({ type: 'success', message: 'Schedule marked done' }));
    } catch (err) {
      const message = err || 'Failed to mark schedule done';
      setInlineError(message);
      dispatch(addNotification({ type: 'error', message }));
    } finally {
      setActiveDoneId(null);
    }
  };

  return (
    <section className="rounded-xl bg-gray-900 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-gray-200">Confirmed Schedules</h2>
        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
          {confirmed.length}
        </span>
      </div>

      {(inlineError || scheduleError) && (
        <p className="rounded-lg border border-red-900 bg-red-950/30 px-3 py-2 text-sm text-red-300">
          {inlineError || scheduleError}
        </p>
      )}

      {confirmed.length === 0 ? (
        <p className="rounded-lg bg-gray-950 px-3 py-4 text-center text-sm text-gray-500">
          No confirmed schedules yet
        </p>
      ) : (
        <div className="space-y-2">
          {confirmed.map((schedule) => {
            const started = isStarted(schedule);
            const scheduleId = schedule.id;
            const inFlight = activeDoneId === scheduleId;
            return (
              <article key={scheduleId} className="rounded-lg bg-gray-950 p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-100 truncate">
                      {schedule.activity_title || schedule.title || 'Scheduled Activity'}
                    </p>
                    <p className="text-sm text-gray-400">{formatScheduleTime(schedule)}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      started ? 'bg-green-900/50 text-green-300' : 'bg-sky-900/50 text-sky-300'
                    }`}
                  >
                    {started ? 'Started' : 'Upcoming'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleMarkDone(scheduleId)}
                    disabled={inFlight}
                    className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {inFlight ? 'Marking...' : 'Mark Done'}
                  </button>
                  <span className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-500">
                    Edit unavailable
                  </span>
                  <span className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-500">
                    Cancel unavailable
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
